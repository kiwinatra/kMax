/*
* @author: potemk.in
* @brief: Real-time log overlay for console, errors, XHR and fetch.
* @desc: Lazy formatting, row pool, rAF rate-limited rendering, prototype XHR hooks,
*       skip [KMOD] logs, restore everything on disable.
*/

import { logger } from '../../core/logger';
import { storage } from '../../core/storage';
import { createElement } from '../../core/dom';

const MAX_LOGS = 150;
const MAX_PER_FRAME = 15;
const MAX_PENDING = 500;
const MAX_ARG = 400;
const AUTOSCROLL_THRESHOLD = 20;
const KMOD_PREFIX = '[KMOD]';

const COLORS: Record<string, string> = {
    log: '#b5bac1', info: '#3ba55c', warn: '#faa81a', error: '#ed4245',
};

type Level = 'log' | 'info' | 'warn' | 'error';

interface Entry { time: string; type: string; level: Level; args: unknown[]; }
interface Row { el: HTMLDivElement; time: HTMLSpanElement; type: HTMLSpanElement; msg: HTMLSpanElement; }

let isEnabled = false;
let wrapper: HTMLDivElement | null = null;
let container: HTMLDivElement | null = null;
const rows: Row[] = [];
const pending: Entry[] = [];
let rafScheduled = false;
let scrollScheduled = false;
let autoScroll = true;

interface Orig {
    log: typeof console.log; warn: typeof console.warn;
    error: typeof console.error; info: typeof console.info;
    debug: typeof console.debug;
    fetch: typeof window.fetch | null;
    xhrOpen: typeof XMLHttpRequest.prototype.open | null;
    xhrSend: typeof XMLHttpRequest.prototype.send | null;
    beacon: typeof navigator.sendBeacon | null;
}
let orig: Orig | null = null;

function fmtArg(a: unknown): string {
    if (a === null) return 'null';
    if (a === undefined) return 'undefined';
    const t = typeof a;
    if (t === 'string') return a as string;
    if (t === 'number' || t === 'boolean' || t === 'bigint') return String(a);
    if (t === 'function') return '[Function]';
    if (t === 'symbol') return (a as symbol).toString();
    if (a instanceof Error) return `${a.name}: ${a.message}`;
    try {
        const s = JSON.stringify(a);
        return s.length > MAX_ARG ? s.slice(0, MAX_ARG) + '…' : s;
    } catch { return String(a); }
}

function fmtArgs(args: unknown[]): string {
    if (args.length === 1) return fmtArg(args[0]);
    let out = '';
    for (let i = 0; i < args.length; i++) {
        if (i > 0) out += ' ';
        out += fmtArg(args[i]);
    }
    return out.length > MAX_ARG ? out.slice(0, MAX_ARG) + '…' : out;
}

function time(): string {
    const d = new Date();
    return d.toLocaleTimeString('ru-RU', { hour12: false }) + '.' + String(d.getMilliseconds()).padStart(3, '0');
}

function queue(type: string, level: Level, args: unknown[]): void {
    if (!isEnabled || !container) return;
    if (typeof args[0] === 'string' && (args[0] as string).includes(KMOD_PREFIX)) return;
    if (pending.length >= MAX_PENDING) pending.shift();
    pending.push({ time: time(), type, level, args });
    scheduleFlush();
}

function scheduleFlush(): void {
    if (rafScheduled) return;
    rafScheduled = true;
    requestAnimationFrame(flush);
}

function makeRow(): Row {
    const el = createElement('div', {
        styles: {
            display: 'flex', gap: '8px', fontSize: '12px', lineHeight: '1.3',
            whiteSpace: 'pre-wrap', wordBreak: 'break-word', opacity: '0.95',
            maxWidth: '90vw', padding: '2px 0', borderBottom: '1px solid rgba(255,255,255,0.04)',
        },
    });
    const timeEl = document.createElement('span');
    timeEl.style.cssText = 'color:#888;flex-shrink:0;min-width:72px;';
    const typeEl = document.createElement('span');
    typeEl.style.cssText = 'font-weight:600;flex-shrink:0;min-width:50px;';
    const msgEl = document.createElement('span');
    msgEl.style.cssText = 'color:#f0f0f0;word-break:break-word;';
    el.appendChild(timeEl); el.appendChild(typeEl); el.appendChild(msgEl);
    return { el, time: timeEl, type: typeEl, msg: msgEl };
}

function acquire(): Row {
    if (rows.length >= MAX_LOGS) return rows.shift()!;
    const r = makeRow();
    rows.push(r);
    return r;
}

function flush(): void {
    rafScheduled = false;
    if (!container || pending.length === 0) return;

    const c = container;
    const wasBottom = c.scrollTop + c.clientHeight >= c.scrollHeight - AUTOSCROLL_THRESHOLD;
    if (wasBottom) autoScroll = true;

    const budget = Math.min(pending.length, MAX_PER_FRAME);
    for (let i = 0; i < budget; i++) {
        const e = pending[i];
        const r = acquire();
        r.time.textContent = e.time;
        r.type.textContent = e.type;
        r.type.style.color = COLORS[e.level] || '#888';
        r.el.style.color = COLORS[e.level] || '#b5bac1';
        r.msg.textContent = fmtArgs(e.args);
        c.appendChild(r.el);
    }
    pending.splice(0, budget);
    if (autoScroll) scheduleScroll();
    if (pending.length > 0) scheduleFlush();
}

function scheduleScroll(): void {
    if (scrollScheduled) return;
    scrollScheduled = true;
    requestAnimationFrame(() => {
        scrollScheduled = false;
        if (container && autoScroll) container.scrollTop = container.scrollHeight;
    });
}

function createUI(): void {
    if (wrapper) return;
    wrapper = createElement('div', {
        styles: {
            position: 'fixed', top: '10px', right: '10px', zIndex: '999999',
            pointerEvents: 'none', maxWidth: '80vw', maxHeight: '90vh',
            overflow: 'hidden', fontFamily: 'monospace', fontSize: '12px',
            lineHeight: '1.4', color: '#e0e0e0', textShadow: '0 0 8px rgba(0,0,0,0.9)',
        },
    });
    container = createElement('div', {
        styles: {
            display: 'flex', flexDirection: 'column', alignItems: 'flex-end',
            gap: '2px', maxHeight: 'calc(90vh - 20px)', overflowY: 'auto',
            scrollbarWidth: 'none', padding: '4px 6px',
        },
    }) as HTMLDivElement;
    container.addEventListener('scroll', () => {
        if (!container) return;
        autoScroll = container.scrollTop + container.clientHeight >= container.scrollHeight - AUTOSCROLL_THRESHOLD;
    }, { passive: true });
    wrapper.appendChild(container);
    document.body.appendChild(wrapper);
}

function teardownUI(): void {
    if (wrapper) { wrapper.remove(); wrapper = null; container = null; }
    rows.length = 0; pending.length = 0;
    rafScheduled = false; scrollScheduled = false; autoScroll = true;
}

const xhrMeta = new WeakMap<XMLHttpRequest, { method: string; url: string }>();

function interceptConsole(): void {
    if (orig) return;
    orig = {
        log: console.log, warn: console.warn, error: console.error,
        info: console.info, debug: console.debug,
        fetch: window.fetch,
        xhrOpen: XMLHttpRequest.prototype.open,
        xhrSend: XMLHttpRequest.prototype.send,
        beacon: navigator.sendBeacon,
    };
    console.log = function (...a: unknown[]) { queue('LOG', 'log', a); orig!.log.apply(console, a as any); };
    console.warn = function (...a: unknown[]) { queue('WARN', 'warn', a); orig!.warn.apply(console, a as any); };
    console.error = function (...a: unknown[]) { queue('ERROR', 'error', a); orig!.error.apply(console, a as any); };
    console.info = function (...a: unknown[]) { queue('INFO', 'info', a); orig!.info.apply(console, a as any); };
    console.debug = function (...a: unknown[]) { queue('DEBUG', 'log', a); orig!.debug.apply(console, a as any); };
}

function interceptErrors(): void {
    window.addEventListener('error', e => queue('ERROR', 'error', [e.message, `${e.filename}:${e.lineno}`]));
    window.addEventListener('unhandledrejection', e => queue('ERROR', 'error', ['Unhandled Rejection:', e.reason]));
}

function interceptXHR(): void {
    if (!orig || !orig.xhrOpen || !orig.xhrSend) return;
    const oo = orig.xhrOpen, os = orig.xhrSend;
    XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: any[]) {
        xhrMeta.set(this, { method, url: String(url) });
        return (oo as any).apply(this, [method, url, ...rest]);
    };
    XMLHttpRequest.prototype.send = function (this: XMLHttpRequest, body?: any) {
        const m = xhrMeta.get(this);
        if (m) {
            queue('XHR', 'info', [m.method, m.url]);
            this.addEventListener('loadend', () => {
                queue('XHR', this.status >= 400 ? 'error' : 'info', [`${m.method} ${m.url} → ${this.status}`]);
            }, { once: true });
        }
        return os.apply(this, [body]);
    };
}

function interceptFetch(): void {
    if (!orig || !orig.fetch) return;
    const of = orig.fetch;
    window.fetch = function (input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url;
        const method = init?.method || 'GET';
        queue('FETCH', 'info', [method, url]);
        return of(input, init).then(
            r => { queue('FETCH', r.ok ? 'info' : 'error', [method, url, '→', r.status]); return r; },
            e => { queue('FETCH', 'error', [method, url, 'ERROR', e]); throw e; },
        );
    } as typeof window.fetch;
}

function interceptBeacon(): void {
    if (!orig || !orig.beacon) return;
    const ob = orig.beacon;
    navigator.sendBeacon = function (url: string | URL, data?: any): boolean {
        queue('BEACON', 'info', [String(url)]);
        return ob(url, data);
    } as typeof navigator.sendBeacon;
}

function restoreAll(): void {
    if (!orig) return;
    console.log = orig.log; console.warn = orig.warn; console.error = orig.error;
    console.info = orig.info; console.debug = orig.debug;
    if (orig.fetch) window.fetch = orig.fetch;
    if (orig.xhrOpen) XMLHttpRequest.prototype.open = orig.xhrOpen;
    if (orig.xhrSend) XMLHttpRequest.prototype.send = orig.xhrSend;
    if (orig.beacon) navigator.sendBeacon = orig.beacon;
    orig = null;
}

export function enable(): void {
    if (isEnabled) return;
    isEnabled = true;
    createUI();
    queue('INFO', 'info', ['🟢 LogView active']);
    interceptConsole();
    interceptErrors();
    interceptXHR();
    interceptFetch();
    interceptBeacon();
    logger.info('📡 LogView enabled');
}

export function disable(): void {
    if (!isEnabled) return;
    isEnabled = false;
    restoreAll();
    teardownUI();
    logger.info('📡 LogView disabled');
}

export function toggle(): boolean {
    const next = !storage.getBoolean('logView');
    storage.setBoolean('logView', next);
    next ? enable() : disable();
    return next;
}

export function apply(): void {
    const on = storage.getBoolean('logView');
    if (on && !isEnabled) enable();
    else if (!on && isEnabled) disable();
}

export function clearLogs(): void {
    if (container) { container.innerHTML = ''; rows.length = 0; }
    pending.length = 0;
}

if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', () => { if (isEnabled) disable(); });
}