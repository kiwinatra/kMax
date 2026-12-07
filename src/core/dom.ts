/*
* @author: potemk.in
* @brief: DOM utilities — selection, creation, waiting, class/style helpers.
* @desc: All functions safe (never throw), typed, cheap.
*/

export function qs<T extends Element = Element>(sel: string, ctx: ParentNode = document): T | null {
    try { return ctx.querySelector<T>(sel); } catch { return null; }
}

export function qsa<T extends Element = Element>(sel: string, ctx: ParentNode = document): T[] {
    try { return Array.from(ctx.querySelectorAll<T>(sel)); } catch { return []; }
}

export function exists(sel: string, ctx: ParentNode = document): boolean {
    return qs(sel, ctx) !== null;
}

export interface ElementOptions {
    className?: string;
    id?: string;
    text?: string;
    html?: string;
    attrs?: Record<string, string>;
    styles?: Partial<CSSStyleDeclaration>;
    events?: Record<string, EventListener>;
    dataset?: Record<string, string>;
}

export function createElement<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    o: ElementOptions = {}
): HTMLElementTagNameMap[K] {
    const el = document.createElement(tag);
    if (o.className) el.className = o.className;
    if (o.id) el.id = o.id;
    if (o.text !== undefined) el.textContent = o.text;
    if (o.html !== undefined) el.innerHTML = o.html; // WARNING: trust only static HTML
    if (o.attrs) {
        for (const [k, v] of Object.entries(o.attrs)) el.setAttribute(k, v);
    }
    if (o.styles) Object.assign(el.style, o.styles);
    if (o.dataset) {
        for (const [k, v] of Object.entries(o.dataset)) el.dataset[k] = v;
    }
    if (o.events) {
        for (const [k, fn] of Object.entries(o.events)) el.addEventListener(k, fn);
    }
    return el;
}

export function createSimpleElement<K extends keyof HTMLElementTagNameMap>(
    tag: K, text?: string, className?: string
): HTMLElementTagNameMap[K] {
    return createElement(tag, { text, className });
}

export function createSvgElement<K extends keyof SVGElementTagNameMap>(
    tag: K,
    attrs?: Record<string, string>
): SVGElementTagNameMap[K] {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
        for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    }
    return el;
}

export function cloneElement<T extends Element>(el: T, deep: boolean = true): T {
    return el.cloneNode(deep) as T;
}

export function removeElements(sel: string, ctx: ParentNode = document): number {
    const els = qsa(sel, ctx);
    for (const el of els) el.remove();
    return els.length;
}

export function hideElements(sel: string, ctx: ParentNode = document): number {
    const els = qsa<HTMLElement>(sel, ctx);
    let c = 0;
    for (const el of els) if (el.style.display !== 'none') { el.style.display = 'none'; c++; }
    return c;
}

export function showElements(sel: string, ctx: ParentNode = document): number {
    const els = qsa<HTMLElement>(sel, ctx);
    let c = 0;
    for (const el of els) if (el.style.display === 'none') { el.style.display = ''; c++; }
    return c;
}

export function toggleElements(sel: string, ctx: ParentNode = document): number {
    const els = qsa<HTMLElement>(sel, ctx);
    for (const el of els) el.style.display = el.style.display === 'none' ? '' : 'none';
    return els.length;
}

export interface WaitOptions {
    timeout?: number;
    throwOnTimeout?: boolean;
}

function getBodyOrRoot(): HTMLElement {
    return document.body || document.documentElement;
}

export function waitForElement<T extends Element = Element>(sel: string, o: WaitOptions = {}): Promise<T> {
    const { timeout = 10000, throwOnTimeout = true } = o;
    return new Promise((res, rej) => {
        const existing = qs<T>(sel);
        if (existing) return res(existing);
        
        let timer: number | null = null;
        let obs: MutationObserver | null = null;
        let rootWait: MutationObserver | null = null;
        
        const cleanup = (): void => {
            if (obs) { obs.disconnect(); obs = null; }
            if (rootWait) { rootWait.disconnect(); rootWait = null; }
            if (timer !== null) { clearTimeout(timer); timer = null; }
        };
        
        const tryResolve = (): void => {
            const el = qs<T>(sel);
            if (el) { cleanup(); res(el); }
        };
        
        const setupObserver = (): void => {
            obs = new MutationObserver(tryResolve);
            obs.observe(getBodyOrRoot(), { childList: true, subtree: true });
        };
        
        if (document.body) {
            setupObserver();
        } else {
            // Если body ещё нет, ждём его появления
            rootWait = new MutationObserver(() => {
                if (document.body) {
                    rootWait?.disconnect();
                    rootWait = null;
                    if (!obs) setupObserver();
                    tryResolve();
                }
            });
            rootWait.observe(document.documentElement, { childList: true });
        }
        
        if (timeout > 0) {
            timer = window.setTimeout(() => {
                cleanup();
                if (throwOnTimeout) rej(new Error(`Element "${sel}" not found within ${timeout}ms`));
                else res(null as unknown as T);
            }, timeout);
        }
    });
}

export function waitForElements<T extends Element = Element>(sel: string, o: WaitOptions = {}): Promise<T[]> {
    return waitForElement(sel, o).then(el => el ? qsa<T>(sel) : []);
}

export function hasClass(el: Element, c: string): boolean {
    try { return el.classList.contains(c); } catch { return false; }
}

export function addClass(el: Element, c: string): void {
    try { el.classList.add(c); } catch {}
}

export function removeClass(el: Element, c: string): void {
    try { el.classList.remove(c); } catch {}
}

export function toggleClass(el: Element, c: string, force?: boolean): boolean {
    try { return el.classList.toggle(c, force); } catch { return false; }
}

export function replaceClass(el: Element, o: string, n: string): void {
    try { if (el.classList.contains(o)) { el.classList.remove(o); el.classList.add(n); } } catch {}
}

export function findParent(el: Element, sel: string): Element | null {
    try {
        let p = el.parentElement;
        while (p) { if (p.matches(sel)) return p; p = p.parentElement; }
    } catch {}
    return null;
}

export function findParentByClass(el: Element, c: string): Element | null {
    return findParent(el, `.${c}`);
}

export function closest<T extends Element = Element>(el: Element, sel: string): T | null {
    try { return el.closest<T>(sel); } catch { return null; }
}

export function isVisible(el: HTMLElement): boolean {
    return el.offsetParent !== null || el.style.display !== 'none';
}

export function isInDOM(el: Element): boolean { return document.contains(el); }
export function getText(el: Element): string { return el.textContent?.trim() || ''; }

export function getAttr(el: Element, a: string): string | null {
    try { return el.getAttribute(a); } catch { return null; }
}

export function insertAfter(el: Element, ref: Element): void {
    try { ref.parentNode?.insertBefore(el, ref.nextSibling); } catch {}
}

export function insertBefore(el: Element, ref: Element): void {
    try { ref.parentNode?.insertBefore(el, ref); } catch {}
}

export function appendTo(el: Element, p: Element): void {
    try { p.appendChild(el); } catch {}
}

export function prependTo(el: Element, p: Element): void {
    try { p.prepend(el); } catch {}
}

export function updateText(el: Element, t: string): void {
    try { if (el.textContent !== t) el.textContent = t; } catch {}
}

export function updateHTML(el: Element, h: string): void {
    try { if (el.innerHTML !== h) el.innerHTML = h; } catch {}
}

export function updateStyle<K extends keyof CSSStyleDeclaration>(el: HTMLElement, prop: K, value: CSSStyleDeclaration[K]): void {
    try { el.style[prop] = value; } catch {}
}

interface StyleTask { el: HTMLElement; prop: string; value: string; }
let sbatch: StyleTask[] = [];
let stimer: number | null = null;

export function batchStyleUpdate(el: HTMLElement, p: string, v: string): void {
    sbatch.push({ el, prop: p, value: v });
    if (stimer !== null) return;
    stimer = window.setTimeout(flushStyleBatch, 50);
}

export function flushStyleBatch(): void {
    if (stimer !== null) { clearTimeout(stimer); stimer = null; }
    if (sbatch.length === 0) return;
    const b = sbatch; sbatch = [];
    for (const { el, prop, value } of b) {
        try { (el.style as any)[prop] = value; } catch {}
    }
}

export const dom = {
    qs, qsa, exists, createElement, createSimpleElement, createSvgElement, cloneElement,
    removeElements, hideElements, showElements, toggleElements,
    waitForElement, waitForElements,
    hasClass, addClass, removeClass, toggleClass, replaceClass,
    findParent, findParentByClass, closest,
    isVisible, isInDOM, getText, getAttr,
    insertAfter, insertBefore, appendTo, prependTo,
    updateText, updateHTML, updateStyle,
    batchStyleUpdate, flushStyleBatch,
};