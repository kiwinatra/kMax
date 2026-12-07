/*
* @author: potemk.in
* @brief: Centralized DOM mutation observer with rAF batching.
* @desc: Single global MutationObserver dispatching batched callbacks once per frame.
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
let subs = new Set<Subscriber>();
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
const MAX_NODES = 2000;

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
    if (!document.documentElement) return;
    
    try {
        observer = new MutationObserver(onMut);
        // Наблюдаем за documentElement, а не body, чтобы работать даже при @run-at document-start
        observer.observe(document.documentElement, OPTIONS);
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
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
}

function resetIdle(): void {
    if (idleTimer) clearTimeout(idleTimer);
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
    
    for (const r of records) {
        if (r.type === 'childList') {
            for (const n of r.addedNodes) {
                if (pAdded.length < MAX_NODES) pAdded.push(n);
            }
        } else if (r.type === 'characterData' && r.target) {
            if (pChar.length < MAX_NODES) pChar.push(r.target);
        } else if (r.type === 'attributes' && r.target instanceof Element) {
            if (pAttr.length < MAX_NODES) pAttr.push(r.target);
        }
        if (pRec.length < MAX_NODES) pRec.push(r);
    }
    
    pDirty = true;
    if (!rafId) rafId = requestAnimationFrame(flush);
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
    
    pAdded = []; 
    pChar = []; 
    pAttr = []; 
    pRec = []; 
    pDirty = false;
    
    const snap = Array.from(subs);
    for (const s of snap) {
        try {
            if (s.filter && s.filter.length > 0 && !matchesAny(batch.addedNodes, s.filter)) continue;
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
                try { if (n.matches(s) || n.querySelector(s)) return true; } catch {}
            }
        } else if (n.parentElement) {
            for (const s of sels) {
                try { if (n.parentElement.matches(s)) return true; } catch {}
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