/*
* @author: potemk.in
* @brief: Centralized DOM mutation observer with rAF batching.
* @desc: Single global MutationObserver dispatching batched callbacks once per frame.
*       Observes <body>, not <html> — head mutations (title, styles, meta) are
*       ignored to avoid triggering the entire feature chain on every SPA nav.
*/

export interface ObserverBatch {
    addedNodes: Node[];
    characterDataNodes: Node[];
    attributeNodes: Element[];
    records: MutationRecord[];
}

export type ObserverCallback = (batch: ObserverBatch) => void;

interface Subscriber {
    id: number;
    cb: ObserverCallback;
    filter?: string[];
}

let observer: MutationObserver | null = null;
const subs = new Set<Subscriber>();
let nextId = 1;
let rafId: number | null = null;
let idleTimer: number | null = null;
let updating = false;

let pAdded: Node[] = [];
let pChar: Node[] = [];
let pAttr: Element[] = [];
let pRec: MutationRecord[] = [];
let pDirty = false;

const IDLE_TIMEOUT = 10000;
const MAX_NODES = 1000;

const OPTIONS: MutationObserverInit = {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['class', 'style', 'src'],
};

export function watchDOM(cb: ObserverCallback, filterSelectors?: string[]): () => void {
    const sub: Subscriber = { id: nextId++, cb, filter: filterSelectors };
    subs.add(sub);
    start();
    resetIdle();

    return () => {
        subs.delete(sub);
        if (subs.size === 0) stop();
    };
}

export function unwatchDOM(cb?: ObserverCallback): void {
    if (cb) {
        for (const sub of subs) {
            if (sub.cb === cb) subs.delete(sub);
        }
    } else {
        subs.clear();
    }
    if (subs.size === 0) stop();
}

function start(): void {
    if (observer) return;

    if (!document.body) {
        // document.body может быть null при @run-at document-start.
        // Ждём его появления в <html> и стартуем наблюдение.
        const waitBody = new MutationObserver(() => {
            if (document.body) {
                waitBody.disconnect();
                start();
            }
        });
        waitBody.observe(document.documentElement, { childList: true });
        return;
    }

    try {
        observer = new MutationObserver(onMut);
        // Наблюдаем именно за body: <head> меняется на каждой навигации Svelte,
        // и эти мутации фичам не нужны.
        observer.observe(document.body, OPTIONS);
    } catch (e) {
        console.error('[KMOD] Observer start failed:', e);
        observer = null;
    }
}

function stop(): void {
    if (observer) {
        try { observer.disconnect(); } catch {}
        observer = null;
    }
    pAdded = []; pChar = []; pAttr = []; pRec = []; pDirty = false;
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    if (idleTimer !== null) { clearTimeout(idleTimer); idleTimer = null; }
}

function resetIdle(): void {
    if (idleTimer !== null) clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => {
        idleTimer = null;
        if ((subs.size === 0 || document.visibilityState === 'hidden') && observer) {
            try { observer.disconnect(); } catch {}
        }
    }, IDLE_TIMEOUT);
}

function onMut(records: MutationRecord[]): void {
    if (updating) return;
    resetIdle();

    let hasUseful = false;

    for (const r of records) {
        if (r.type === 'childList') {
            for (const n of r.addedNodes) {
                if (pAdded.length >= MAX_NODES) break;
                pAdded.push(n);
                hasUseful = true;
            }
        } else if (r.type === 'characterData' && r.target) {
            if (pChar.length < MAX_NODES) {
                pChar.push(r.target);
                hasUseful = true;
            }
        } else if (r.type === 'attributes' && r.target instanceof Element) {
            if (pAttr.length < MAX_NODES) {
                pAttr.push(r.target);
                hasUseful = true;
            }
        }
        if (pRec.length < MAX_NODES) pRec.push(r);
    }

    // Если нечего рассылать — не дёргаем rAF и не тратим кадр
    if (!hasUseful) return;

    pDirty = true;
    if (rafId === null) rafId = requestAnimationFrame(flush);
}

function flush(): void {
    rafId = null;
    if (!pDirty) return;

    const batch: ObserverBatch = {
        addedNodes: pAdded,
        characterDataNodes: pChar,
        attributeNodes: pAttr,
        records: pRec,
    };

    pAdded = []; pChar = []; pAttr = []; pRec = []; pDirty = false;

    // Быстрый выход: если нет addedNodes, фильтрованным фичам делать нечего.
    // unfiltered-фичи всё равно получат batch, но это их ответственность.
    for (const s of Array.from(subs)) {
        try {
            if (s.filter && s.filter.length > 0) {
                if (batch.addedNodes.length === 0) continue;
                if (!matchesAny(batch.addedNodes, s.filter)) continue;
            }
            s.cb(batch);
        } catch (e) {
            console.error('[KMOD] Observer cb error:', e);
        }
    }
}

function matchesAny(nodes: Node[], sels: string[]): boolean {
    for (const n of nodes) {
        if (n instanceof Element) {
            for (const s of sels) {
                try {
                    if (n.matches(s) || n.querySelector(s)) return true;
                } catch {}
            }
        } else if (n.parentElement) {
            const p = n.parentElement;
            for (const s of sels) {
                try { if (p.matches(s)) return true; } catch {}
            }
        }
    }
    return false;
}

export function startUpdating(): void { updating = true; }
export function endUpdating(): void { updating = false; }

export function withUpdating<T>(fn: () => T): T {
    updating = true;
    try { return fn(); } finally { updating = false; }
}

export function isObserverActive(): boolean { return observer !== null; }
export function getObserverCallbackCount(): number { return subs.size; }

export function clearObservers(): void {
    subs.clear();
    stop();
}

if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && subs.size > 0) {
            start();
            resetIdle();
        }
    });
}