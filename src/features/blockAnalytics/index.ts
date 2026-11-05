/*
* @author: potemk.in
* @brief: Replaces AppTracer SDK identifiers with fake ones.
* @desc: Requests pass through with fake bodies; SDK sees success; host app
*       untouched. No Storage.prototype patching — only key-targeted cleaner.
*/

import { logger } from '../../core/logger';
import { storage } from '../../core/storage';

const URL_PATTERNS = [
    'apptracer.ru', 'apptracer.', 'sdk-api.apptracer.ru', '/perf/upload',
    '/api/crash/trackSession', '/api/crash/uploadBatch', 'uploadBatch',
    'uploadSession', 'uploadSessionInfo', 'trackSession',
];

const KEYS_EXACT = new Set<string>([
    'tracer-device-id', 'apptracer_device', 'apptracer_session', 'apptracer_user',
]);
const PREFIX = 'tracer-mute-';
const PROBE = '__ls_tracer_test';
const COOKIE_NAMES = new Set<string>(['tracer-device-id', 'apptracer']);
const GLOBALS = ['TracerSDK2', 'TracerSDK', 'tracerMain', 'Tracer', 'tracer', 'tracerInstance'];
const PROTECTED = ['kmod_', 'kmod-'];
const GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const ID_KEYS = ['sessionUuid', 'deviceId', 'sessionId', 'userId'];

let isBlocking = false;
let fakeDevice = '';
let fakeSession = '';
let fakeUser = '';
let reqCount = 0;
let blockCount = 0;

interface Orig {
    xhrOpen: typeof XMLHttpRequest.prototype.open;
    xhrSend: typeof XMLHttpRequest.prototype.send;
    xhrSetHeader: typeof XMLHttpRequest.prototype.setRequestHeader;
    fetch: typeof window.fetch;
    beacon: typeof navigator.sendBeacon;
    imageSrc: PropertyDescriptor | undefined;
    wsSend: typeof WebSocket.prototype.send | undefined;
    cookieDesc: PropertyDescriptor | undefined;
    globals: Map<string, unknown>;
}
let orig: Orig | null = null;
let cleanerStop: (() => void) | null = null;

const FAKE_SRC = new WeakMap<Function, string>();
let origToString: typeof Function.prototype.toString | null = null;

function native<T extends Function>(fn: T, name: string): T {
    const src = `function ${name}() { [native code] }`;
    try { FAKE_SRC.set(fn, src); } catch {}
    try { Object.defineProperty(fn, 'name', { value: name, configurable: true }); } catch {}
    try {
        const fake = function toString() { return src; };
        FAKE_SRC.set(fake, 'function toString() { [native code] }');
        Object.defineProperty(fn, 'toString', { value: fake, writable: false, configurable: true });
    } catch {}
    return fn;
}

function installToString(): void {
    if (origToString) return;
    origToString = Function.prototype.toString;
    const guard = function toString(this: Function) {
        const f = FAKE_SRC.get(this);
        return f !== undefined ? f : origToString!.call(this);
    };
    FAKE_SRC.set(guard, 'function toString() { [native code] }');
    try { Object.defineProperty(guard, 'name', { value: 'toString', configurable: true }); } catch {}
    Function.prototype.toString = guard;
}

function restoreToString(): void {
    if (origToString) { Function.prototype.toString = origToString; origToString = null; }
}

function uid(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
}

function isUrl(url: string): boolean {
    if (!url) return false;
    const l = url.toLowerCase();
    for (const p of URL_PATTERNS) if (l.includes(p)) return true;
    return false;
}

function isStorageKey(k: string): boolean {
    if (!k) return false;
    for (const p of PROTECTED) if (k.startsWith(p)) return false;
    return k.startsWith(PREFIX) || k === PROBE || KEYS_EXACT.has(k);
}

function isCookie(name: string): boolean {
    if (!name) return false;
    for (const p of PROTECTED) if (name.startsWith(p)) return false;
    return COOKIE_NAMES.has(name);
}

function rewriteBody<T>(body: T): T {
    if (typeof body !== 'string' || body.length === 0 || body[0] !== '{') return body;
    let parsed: any;
    try { parsed = JSON.parse(body); } catch { return body; }
    if (!parsed || typeof parsed !== 'object') return body;

    let changed = false;
    for (const k of ID_KEYS) {
        if (typeof parsed[k] === 'string' && parsed[k].length > 0) {
            if (k === 'sessionUuid' || k === 'sessionId') parsed[k] = fakeSession;
            else if (k === 'deviceId') parsed[k] = fakeDevice;
            else if (k === 'userId') parsed[k] = fakeUser;
            changed = true;
        }
    }
    if (Array.isArray(parsed.sessions)) {
        for (const s of parsed.sessions) {
            if (s && typeof s === 'object') {
                if (typeof s.sessionUuid === 'string') { s.sessionUuid = fakeSession; changed = true; }
                if (typeof s.deviceId === 'string') { s.deviceId = fakeDevice; changed = true; }
            }
        }
    }
    if (Array.isArray(parsed.samples)) {
        for (const s of parsed.samples) {
            if (s && typeof s === 'object' && s.attributes && typeof s.attributes === 'object') {
                for (const k of ID_KEYS) {
                    if (typeof s.attributes[k] === 'string') {
                        if (k === 'sessionUuid' || k === 'sessionId') s.attributes[k] = fakeSession;
                        else if (k === 'deviceId') s.attributes[k] = fakeDevice;
                        else if (k === 'userId') s.attributes[k] = fakeUser;
                        changed = true;
                    }
                }
            }
        }
    }
    return (changed ? JSON.stringify(parsed) : body) as T;
}

const xhrMeta = new WeakMap<XMLHttpRequest, { method: string; url: string }>();

function patchXHR(): void {
    if (!orig) return;
    const oo = orig.xhrOpen, os = orig.xhrSend, oh = orig.xhrSetHeader;
    XMLHttpRequest.prototype.open = native(function open(this: XMLHttpRequest, method: string, url: string | URL, ...rest: any[]) {
        try { xhrMeta.set(this, { method, url: String(url) }); } catch {}
        return (oo as any).apply(this, [method, url, ...rest]);
    }, 'open') as any;
    XMLHttpRequest.prototype.setRequestHeader = native(function setRequestHeader(this: XMLHttpRequest, h: string, v: string) {
        const m = xhrMeta.get(this);
        if (m && isUrl(m.url)) return;
        return oh.call(this, h, v);
    }, 'setRequestHeader') as any;
    XMLHttpRequest.prototype.send = native(function send(this: XMLHttpRequest, body?: any) {
        const m = xhrMeta.get(this);
        if (m && isUrl(m.url)) {
            blockCount++; reqCount++;
            try { body = rewriteBody(body); } catch {}
            logger.debug(`🕵️ [#${reqCount}] XHR → ${m.url}`, '(fake body)');
        }
        return os.call(this, body);
    }, 'send') as any;
}

function patchFetch(): void {
    if (!orig) return;
    const of = orig.fetch;
    window.fetch = native(function fetch(this: Window | undefined, input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
        let url = '';
        try {
            url = typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url;
        } catch {}
        if (isUrl(url)) {
            reqCount++; blockCount++;
            let body: unknown = init?.body;
            try { body = rewriteBody(body); } catch {}
            if (init && body !== init.body) init = { ...init, body: body as BodyInit | null | undefined };
            logger.debug(`🕵️ [#${reqCount}] FETCH → ${url}`, '(fake body)');
        }
        return Reflect.apply(of, this as any, [input, init]);
    }, 'fetch') as typeof window.fetch;
}

function patchBeacon(): void {
    if (!orig) return;
    const ob = orig.beacon;
    navigator.sendBeacon = native(function sendBeacon(this: Navigator | undefined, url: string | URL, data?: any): boolean {
        const u = String(url);
        if (isUrl(u)) { reqCount++; blockCount++; logger.debug(`🕵️ [#${reqCount}] BEACON → ${u}`); }
        return Reflect.apply(ob, this as any, [url, data]);
    }, 'sendBeacon') as typeof navigator.sendBeacon;
}

function patchImage(): void {
    if (!orig?.imageSrc) return;
    const d = orig.imageSrc;
    if (!d.get || !d.set) return;
    try {
        Object.defineProperty(HTMLImageElement.prototype, 'src', {
            get: native(function src(this: HTMLImageElement) { return d.get!.call(this); }, 'src'),
            set: native(function src(this: HTMLImageElement, v: string) {
                if (isUrl(String(v))) {
                    reqCount++; blockCount++;
                    logger.debug(`🕵️ [#${reqCount}] IMG → ${v}`);
                    return d.set!.call(this, GIF);
                }
                return d.set!.call(this, v);
            }, 'src'),
            configurable: true, enumerable: d.enumerable,
        });
    } catch {}
}

function patchWS(): void {
    if (typeof WebSocket === 'undefined' || !orig?.wsSend) return;
    const os = orig.wsSend;
    try {
        WebSocket.prototype.send = native(function send(this: WebSocket, data: any) {
            try {
                if (isUrl(this.url)) { reqCount++; blockCount++; logger.debug(`🕵️ [#${reqCount}] WS → ${this.url}`); }
            } catch {}
            return os.call(this, data);
        }, 'send');
    } catch {}
}

function installCleaner(): () => void {
    const kill = (): void => {
        for (const s of [localStorage, sessionStorage]) {
            try {
                const doomed: string[] = [];
                for (let i = 0; i < s.length; i++) {
                    const k = s.key(i);
                    if (k && isStorageKey(k)) doomed.push(k);
                }
                for (const k of doomed) { try { s.removeItem(k); } catch {} }
            } catch {}
        }
    };
    const onStorage = (e: StorageEvent): void => { if (e.key && isStorageKey(e.key)) kill(); };
    window.addEventListener('storage', onStorage);
    const interval = window.setInterval(kill, 300);
    kill();
    return () => {
        window.removeEventListener('storage', onStorage);
        window.clearInterval(interval);
    };
}

function patchCookies(): void {
    const d = orig?.cookieDesc;
    if (!d?.get || !d?.set) return;
    try {
        Object.defineProperty(document, 'cookie', {
            get: native(function get(this: Document) {
                const c = d.get!.call(this);
                if (typeof c !== 'string') return c;
                return c.split(';').filter(x => !isCookie(x.trim().split('=')[0] || '')).join(';');
            }, 'get cookie'),
            set: native(function set(this: Document, v: string) {
                if (isCookie(v.split('=')[0]?.trim() || '')) return;
                d.set!.call(this, v);
            }, 'set cookie'),
            configurable: true,
        });
    } catch {}
}

function killGlobals(): void {
    if (!orig) return;
    for (const n of GLOBALS) {
        try {
            const w = window as any;
            if (typeof w[n] === 'undefined') continue;
            orig.globals.set(n, w[n]);
            try { delete w[n]; } catch { try { w[n] = undefined; } catch {} }
        } catch {}
    }
}

function restoreGlobals(): void {
    if (!orig) return;
    for (const [n, v] of orig.globals) {
        try { (window as any)[n] = v; } catch {}
    }
    orig.globals.clear();
}

let origErr: typeof console.error | null = null;

function patchConsole(): void {
    if (origErr) return;
    origErr = console.error;
    console.error = native(function error(this: Console | undefined, ...args: unknown[]) {
        const s = args.map(String).join(' ');
        if (s.includes('apptracer') || s.includes('TracerSDK') || s.includes('setRequestHeader') || s.includes('state must be OPENED')) return;
        Reflect.apply(origErr!, this as any, args as any);
    }, 'error') as typeof console.error;
}

function restoreConsole(): void {
    if (origErr) { console.error = origErr; origErr = null; }
}

function purgeCookies(): void {
    if (!orig) return;
    try {
        const c = document.cookie;
        if (!c || !orig.cookieDesc?.set) return;
        for (const x of c.split(';')) {
            const name = x.trim().split('=')[0] || '';
            if (isCookie(name)) {
                try { orig.cookieDesc.set.call(document, `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`); } catch {}
            }
        }
    } catch {}
}

export function enable(): void {
    if (isBlocking) return;
    isBlocking = true;
    installToString();
    fakeDevice = uid(); fakeSession = uid(); fakeUser = uid();
    reqCount = 0; blockCount = 0;

    orig = {
        xhrOpen: XMLHttpRequest.prototype.open,
        xhrSend: XMLHttpRequest.prototype.send,
        xhrSetHeader: XMLHttpRequest.prototype.setRequestHeader,
        fetch: window.fetch,
        beacon: navigator.sendBeacon,
        imageSrc: Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src'),
        wsSend: typeof WebSocket !== 'undefined' ? WebSocket.prototype.send : undefined,
        cookieDesc: Object.getOwnPropertyDescriptor(Document.prototype, 'cookie') || Object.getOwnPropertyDescriptor(document, 'cookie'),
        globals: new Map(),
    };

    patchXHR(); patchFetch(); patchBeacon(); patchImage(); patchWS();
    patchCookies(); patchConsole(); killGlobals(); purgeCookies();
    cleanerStop = installCleaner();

    logger.info('🔥 AppTracer blocked (IDs replaced, host app untouched)');
}

export function disable(): void {
    if (!isBlocking) return;
    isBlocking = false;

    if (cleanerStop) { try { cleanerStop(); } catch {} cleanerStop = null; }

    if (orig) {
        try { XMLHttpRequest.prototype.open = orig.xhrOpen; } catch {}
        try { XMLHttpRequest.prototype.send = orig.xhrSend; } catch {}
        try { XMLHttpRequest.prototype.setRequestHeader = orig.xhrSetHeader; } catch {}
        try { window.fetch = orig.fetch; } catch {}
        try { navigator.sendBeacon = orig.beacon; } catch {}
        try { if (orig.imageSrc) Object.defineProperty(HTMLImageElement.prototype, 'src', orig.imageSrc); } catch {}
        try { if (orig.wsSend && typeof WebSocket !== 'undefined') WebSocket.prototype.send = orig.wsSend; } catch {}
        try { if (orig.cookieDesc) Object.defineProperty(document, 'cookie', orig.cookieDesc); } catch {}
        restoreConsole();
        restoreGlobals();
        orig = null;
    }

    restoreToString();
    reqCount = 0; blockCount = 0;
    logger.info('✅ AppTracer block disabled (refresh recommended)');
}

export function toggle(): boolean {
    const next = !storage.getBoolean('blockAnalytics');
    storage.setBoolean('blockAnalytics', next);
    next ? enable() : disable();
    return next;
}

export function isEnabled(): boolean { return isBlocking; }

export function getStats() {
    return { enabled: isBlocking, total: reqCount, blocked: blockCount, fakeDeviceId: fakeDevice, fakeSessionId: fakeSession, fakeUserId: fakeUser };
}