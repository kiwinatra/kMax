/*
* @author: potemk.in
* @brief: Badges for beta testers, developers, bug hunters, loved ones.
* @desc: Appends small icons next to the nickname inside <span class="name">.
*
*       ── HOW TO EDIT ROLES ──────────────────────────────────────
*       Fill ROLE_MAP below. Key = nickname as it appears in DOM
*       (case / ё / spaces are normalized).
*       Value = array of roles: 'dev' | 'bug' | 'heart'.
*       'verified' is granted automatically to every OFFSETS.betaTesters
*       match — don't add it here.
*       ────────────────────────────────────────────────────────────
*/

import { logger } from '../../core/logger';
import { storage } from '../../core/storage';
import { qsa } from '../../core/dom';
import { OFFSETS } from '../../offsets';
import { ObserverBatch } from '../../core/observer';

// ============================================================
// ★ EDIT THIS SECTION TO MANAGE ROLES ★
// ============================================================

type Role = 'dev' | 'bug' | 'heart';

const ROLE_MAP: Record<string, Role[]> = {
    'потемкин александр': ['dev'],
    'тимофей борин':      ['bug'],
    'борин тимофей':      ['bug'],
    'тимоха':             ['bug'],
};

// ============================================================
// CONSTANTS
// ============================================================

const MARK = 'kmodCrown';
const BADGE = 'kmod-badge';
const STYLE_ID = 'kmod-crown-styles';
const TOOLTIP_ID = 'kmod-badge-tooltip';
const BETA_CACHE_MAX = 200;
const TOOLTIP_DELAY = 180;
const TOOLTIP_OFFSET = 8;
const RESCAN_INTERVAL = 1500;

type BadgeType = 'verified' | Role;

const TOOLTIP_TEXTS: Record<BadgeType, string> = {
    verified: 'Верифицированный пользователь',
    dev: 'Разработчик',
    bug: 'Баг-хантер',
    heart: '<3',
};

const NAME_WRAPPERS = [
    'span.name.svelte-1riu5uh',
    'span.name.svelte-6bkz6t',
    'span.name',
];

const NAME_TEXTS = [
    OFFSETS.classes.name,
    'span.text.svelte-1riu5uh',
    '.text.svelte-1riu5uh',
    'span.text',
];

const COMBINED_TEXT = NAME_TEXTS.join(',');
const COMBINED_WRAPPER = NAME_WRAPPERS.join(',');

// ============================================================
// STATE
// ============================================================

let isEnabled = false;
const betaCache = new Map<string, boolean>();
let rescanTimer: number | null = null;

// ============================================================
// STYLES
// ============================================================

function ensureStyles(): void {
    if (document.getElementById(STYLE_ID)) return;
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = `
.${BADGE} {
    display: inline-flex !important;
    align-items: center;
    justify-content: center;
    vertical-align: middle;
    margin-left: 4px;
    flex-shrink: 0;
    line-height: 0;
    width: 16px;
    height: 16px;
    position: relative;
    top: -0.08em;
    cursor: help;
}
.${BADGE} svg { display: block; width: 16px; height: 16px; }
.${BADGE}-verified { color: inherit; }
.${BADGE}-dev { color: #a78bfa; }
.${BADGE}-bug { color: #fb923c; }
.${BADGE}-heart { color: #f472b6; }
#${TOOLTIP_ID} {
    position: fixed;
    z-index: 2147483647;
    pointer-events: none;
    padding: 6px 10px;
    border-radius: 8px;
    background: rgba(15, 15, 25, 0.96);
    color: #f0f0f0;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.2px;
    white-space: nowrap;
    border: 1px solid rgba(255, 255, 255, 0.08);
    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.5);
    opacity: 0;
    transform: translateY(-3px);
    transition: opacity 0.15s ease, transform 0.15s ease;
}
#${TOOLTIP_ID}.kmod-tt-visible { opacity: 1; transform: translateY(0); }
#${TOOLTIP_ID}::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: -5px;
    transform: translateX(-50%) rotate(45deg);
    width: 8px;
    height: 8px;
    background: rgba(15, 15, 25, 0.96);
    border-right: 1px solid rgba(255, 255, 255, 0.08);
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
`;
    document.head.appendChild(s);
}

function removeStyles(): void {
    document.getElementById(STYLE_ID)?.remove();
    document.getElementById(TOOLTIP_ID)?.remove();
}

// ============================================================
// TOOLTIP
// ============================================================

let tooltipEl: HTMLDivElement | null = null;
let tooltipTimer: number | null = null;
let currentBadge: HTMLElement | null = null;

function ensureTooltip(): HTMLDivElement {
    if (tooltipEl && document.body.contains(tooltipEl)) return tooltipEl;
    const el = document.createElement('div');
    el.id = TOOLTIP_ID;
    document.body.appendChild(el);
    tooltipEl = el;
    return el;
}

function showTooltip(badge: HTMLElement): void {
    const type = badge.dataset.kmodBadge as BadgeType | undefined;
    if (!type) return;
    const text = TOOLTIP_TEXTS[type];
    if (!text) return;

    const el = ensureTooltip();
    el.textContent = text;
    el.classList.remove('kmod-tt-visible');

    requestAnimationFrame(() => {
        if (!badge.isConnected) return;
        const rect = badge.getBoundingClientRect();
        const ttRect = el.getBoundingClientRect();
        let left = rect.left + rect.width / 2 - ttRect.width / 2;
        let top = rect.top - ttRect.height - TOOLTIP_OFFSET;
        const m = 6;
        if (left < m) left = m;
        if (left + ttRect.width > window.innerWidth - m) left = window.innerWidth - ttRect.width - m;
        if (top < m) top = rect.bottom + TOOLTIP_OFFSET;
        el.style.left = `${Math.round(left)}px`;
        el.style.top = `${Math.round(top)}px`;
        el.classList.add('kmod-tt-visible');
    });
}

function hideTooltip(): void {
    if (tooltipTimer !== null) { clearTimeout(tooltipTimer); tooltipTimer = null; }
    currentBadge = null;
    if (tooltipEl) tooltipEl.classList.remove('kmod-tt-visible');
}

function onPointerOver(e: Event): void {
    const t = e.target as Element | null;
    if (!t) return;
    const badge = t.closest?.('.' + BADGE) as HTMLElement | null;
    if (!badge || !badge.dataset.kmodBadge || badge === currentBadge) return;
    hideTooltip();
    currentBadge = badge;
    tooltipTimer = window.setTimeout(() => {
        tooltipTimer = null;
        if (currentBadge === badge && badge.isConnected) showTooltip(badge);
    }, TOOLTIP_DELAY);
}

function onPointerOut(e: Event): void {
    const t = e.target as Element | null;
    if (!t) return;
    if (t.closest?.('.' + BADGE) === currentBadge) hideTooltip();
}

function installTooltip(): void {
    document.addEventListener('mouseover', onPointerOver, true);
    document.addEventListener('mouseout', onPointerOut, true);
    window.addEventListener('scroll', hideTooltip, true);
    window.addEventListener('blur', hideTooltip);
}

function uninstallTooltip(): void {
    document.removeEventListener('mouseover', onPointerOver, true);
    document.removeEventListener('mouseout', onPointerOut, true);
    window.removeEventListener('scroll', hideTooltip, true);
    window.removeEventListener('blur', hideTooltip);
}

// ============================================================
// NORMALIZATION
// ============================================================

function normalize(name: string): string {
    if (!name) return '';
    return name
        .toLowerCase()
        .replace(/ё/g, 'е')
        .replace(/[\s\u00A0\u2000-\u200B\u202F\u205F\u3000]+/g, ' ')
        .trim();
}

function isBeta(name: string): boolean {
    const n = normalize(name);
    if (!n) return false;
    const cached = betaCache.get(n);
    if (cached !== undefined) return cached;
    const result = OFFSETS.betaTesters.some(t => {
        const nt = normalize(t);
        if (!nt) return false;
        return n === nt || n.includes(nt) || nt.includes(n);
    });
    if (betaCache.size >= BETA_CACHE_MAX) betaCache.clear();
    betaCache.set(n, result);
    return result;
}

// ============================================================
// BADGE FACTORIES
// ============================================================

const NS = 'http://www.w3.org/2000/svg';

function makeRoot(type: BadgeType): HTMLElement {
    const i = document.createElement('i');
    i.className = `icon svelte-i2tuez ${BADGE} ${BADGE}-${type}`;
    i.dataset.kmodBadge = type;
    return i;
}

function svg(viewBox: string): SVGSVGElement {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('viewBox', viewBox);
    s.setAttribute('width', '16');
    s.setAttribute('height', '16');
    return s;
}

function createVerified(): HTMLElement {
    const i = makeRoot('verified');
    const s = svg('0 0 16 16');
    const use = document.createElementNS(NS, 'use');
    use.setAttribute('href', '#icon_verification_mini_themed');
    s.appendChild(use);
    i.appendChild(s);
    return i;
}

function createDev(): HTMLElement {
    const i = makeRoot('dev');
    const s = svg('0 0 16 16');
    s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '1.8');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    for (const d of ['M5.5 5L2.5 8L5.5 11', 'M10.5 5L13.5 8L10.5 11', 'M9 3.5L7 12.5']) {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', d);
        s.appendChild(p);
    }
    i.appendChild(s);
    return i;
}

function createBug(): HTMLElement {
    const i = makeRoot('bug');
    const s = svg('0 0 16 16');
    s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '1.5');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    const el = document.createElementNS(NS, 'ellipse');
    el.setAttribute('cx', '8');
    el.setAttribute('cy', '9.5');
    el.setAttribute('rx', '3');
    el.setAttribute('ry', '3.5');
    s.appendChild(el);
    for (const d of ['M8 6V3.5', 'M6 3.5L7 5', 'M10 3.5L9 5', 'M5 8L2.5 7.5', 'M5 10.5L2.5 11.5', 'M11 8L13.5 7.5', 'M11 10.5L13.5 11.5']) {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', d);
        s.appendChild(p);
    }
    i.appendChild(s);
    return i;
}

function createHeart(): HTMLElement {
    const i = makeRoot('heart');
    const s = svg('0 0 24 24');
    s.setAttribute('fill', 'currentColor');
    s.setAttribute('stroke', 'none');
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', 'M12 21s-7.5-4.9-9.5-9.2C.9 8.7 2.8 5 6.3 5c2 0 3.5 1.1 4.7 2.6C12.2 6.1 13.7 5 15.7 5c3.5 0 5.4 3.7 3.8 6.8C19.5 16.1 12 21 12 21z');
    s.appendChild(p);
    i.appendChild(s);
    return i;
}

function createBadge(type: BadgeType): HTMLElement {
    if (type === 'verified') return createVerified();
    if (type === 'dev') return createDev();
    if (type === 'bug') return createBug();
    return createHeart();
}

// ============================================================
// LOOKUP
// ============================================================

function findWrapper(el: Element | null): HTMLElement | null {
    if (!el) return null;
    for (const s of NAME_WRAPPERS) {
        try { if (el.matches(s)) return el as HTMLElement; } catch {}
    }
    for (const s of NAME_WRAPPERS) {
        try { const w = el.closest(s); if (w) return w as HTMLElement; } catch {}
    }
    return null;
}

function getText(w: HTMLElement): string {
    for (const s of NAME_TEXTS) {
        const el = w.querySelector(s);
        if (el) {
            const t = (el.textContent || '').trim();
            if (t) return t;
        }
    }
    return (w.textContent || '').trim();
}

// ============================================================
// SYNC
// ============================================================

function sync(w: HTMLElement): boolean {
    const name = getText(w);
    if (!name) return false;
    const norm = normalize(name);
    const beta = isBeta(name);
    const roles: Role[] = beta ? (ROLE_MAP[norm] || []) : [];

    const expected: BadgeType[] = [];
    if (beta) expected.push('verified');
    for (const r of roles) expected.push(r);

    const nativeIcon = w.querySelector('i.icon.svelte-i2tuez:not(.' + BADGE + ')');
    if (nativeIcon) {
        const i = expected.indexOf('verified');
        if (i >= 0) expected.splice(i, 1);
    }

    const present = Array.from(w.querySelectorAll<HTMLElement>('.' + BADGE)).map(el => el.dataset.kmodBadge || '');
    const needRebuild = present.length !== expected.length || present.some((t, i) => t !== expected[i]);
    if (!needRebuild) return false;

    w.querySelectorAll('.' + BADGE).forEach(el => el.remove());
    for (const t of expected) w.appendChild(createBadge(t));

    if (expected.length > 0) w.dataset[MARK] = 'true';
    else delete w.dataset[MARK];
    return true;
}

// ============================================================
// BATCH
// ============================================================

function processBatch(batch?: ObserverBatch): number {
    let count = 0;
    const seen = new WeakSet<HTMLElement>();

    const handle = (w: HTMLElement | null): void => {
        if (!w || seen.has(w)) return;
        seen.add(w);
        if (sync(w)) count++;
    };

    if (batch) {
        for (const node of batch.addedNodes) {
            if (node instanceof Element) {
                handle(findWrapper(node));
                node.querySelectorAll<HTMLElement>(COMBINED_TEXT).forEach(el => handle(findWrapper(el)));
                node.querySelectorAll<HTMLElement>(COMBINED_WRAPPER).forEach(handle);
            } else if (node.nodeType === Node.TEXT_NODE) {
                const p = (node as Text).parentElement;
                if (!p) continue;
                if (p.matches(COMBINED_TEXT)) handle(findWrapper(p));
                else if (p.matches(COMBINED_WRAPPER)) handle(p as HTMLElement);
            }
        }
        for (const node of batch.characterDataNodes) {
            const p = (node as Node).parentElement;
            if (!p) continue;
            if (p.matches(COMBINED_TEXT)) handle(findWrapper(p));
            else if (p.matches(COMBINED_WRAPPER)) handle(p as HTMLElement);
        }
        for (const el of batch.attributeNodes) {
            if (!(el instanceof Element)) continue;
            if (el.matches(COMBINED_TEXT)) handle(findWrapper(el));
            else if (el.matches(COMBINED_WRAPPER)) handle(el as HTMLElement);
        }
    } else {
        for (const s of NAME_WRAPPERS) qsa<HTMLElement>(s).forEach(handle);
    }
    return count;
}

function fullRescan(): number {
    let count = 0;
    const seen = new WeakSet<HTMLElement>();
    for (const s of NAME_WRAPPERS) {
        qsa<HTMLElement>(s).forEach(w => {
            if (seen.has(w)) return;
            seen.add(w);
            if (sync(w)) count++;
        });
    }
    return count;
}

// ============================================================
// AUTO-RESCAN
// ============================================================

function startRescan(): void {
    if (rescanTimer !== null) return;
    rescanTimer = window.setInterval(() => {
        if (!isEnabled) return;
        if (document.visibilityState !== 'visible') return;
        if (!storage.getBoolean('showCrown')) return;
        try { fullRescan(); } catch (e) { logger.error('Auto-rescan failed:', e); }
    }, RESCAN_INTERVAL);
    logger.debug(`🔄 Auto-rescan started (every ${RESCAN_INTERVAL}ms)`);
}

function stopRescan(): void {
    if (rescanTimer === null) return;
    clearInterval(rescanTimer);
    rescanTimer = null;
    logger.debug('🔄 Auto-rescan stopped');
}

// ============================================================
// REMOVE
// ============================================================

function removeAll(): void {
    hideTooltip();
    for (const s of NAME_WRAPPERS) {
        for (const w of qsa<HTMLElement>(s)) {
            if (!w.querySelector('.' + BADGE) && w.dataset[MARK] !== 'true') continue;
            w.querySelectorAll('.' + BADGE).forEach(n => n.remove());
            delete w.dataset[MARK];
        }
    }
}

// ============================================================
// PUBLIC API
// ============================================================

export function apply(batch?: ObserverBatch): void {
    if (!storage.getBoolean('showCrown')) { removeAll(); return; }
    const count = processBatch(batch);
    if (count > 0) logger.debug(`✅ Synced badges on ${count} name node(s)`);
}

export function enable(): void {
    if (isEnabled) return;
    isEnabled = true;
    ensureStyles();
    installTooltip();
    logger.info('✅ Badges enabled');
    apply();
    startRescan();
}

export function disable(): void {
    if (!isEnabled) return;
    isEnabled = false;
    stopRescan();
    uninstallTooltip();
    removeAll();
    removeStyles();
    betaCache.clear();
    logger.info('✅ Badges disabled');
}

export function toggle(): boolean {
    const next = !storage.getBoolean('showCrown');
    storage.setBoolean('showCrown', next);
    next ? enable() : disable();
    return next;
}

export function isFeatureEnabled(): boolean { return isEnabled; }