/*
* @author: potemk.in
* @brief: Random dot badge next to every message (like chess.com).
* @desc: Incoming → dot on the right of the bubble. Outgoing → dot on the left.
*       Symbol+color fixed per message element via WeakMap (no flicker on re-render).
*/

import { logger } from '../../core/logger';
import { storage } from '../../core/storage';
import { qsa } from '../../core/dom';
import { ObserverBatch } from '../../core/observer';

const DOT_CLASS = 'kmod-msg-dot';
const STYLE_ID = 'kmod-msg-dot-styles';

const MSG_SEL = '.message.svelte-1htnb3l, .message';

type Variant = {
    symbol: string;
    color: string;
    bg: string;
};

const VARIANTS: Variant[] = [
    { symbol: '!!', color: '#0f172a', bg: '#22d3ee' }, // бирюзовый
    { symbol: '!',  color: '#0f172a', bg: '#22c55e' }, // зелёный
    { symbol: '-',  color: '#e5e7eb', bg: '#6b7280' }, // серый
    { symbol: '?',  color: '#fff',    bg: '#ef4444' }, // красный
    { symbol: '??', color: '#fff',    bg: '#7f1d1d' }, // кровавый
];

const assignments = new WeakMap<HTMLElement, Variant>();

let isEnabled = false;

function ensureStyles(): void {
    if (document.getElementById(STYLE_ID)) return;
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = `
.${DOT_CLASS} {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    width: 16px;
    height: 16px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-family: 'JetBrains Mono', ui-monospace, monospace;
    font-size: 10px;
    font-weight: 800;
    line-height: 1;
    letter-spacing: -0.5px;
    user-select: none;
    pointer-events: none;
    z-index: 5;
    box-shadow: 0 2px 6px rgba(0,0,0,0.25);
}
.${DOT_CLASS}--in  { right: -22px; }
.${DOT_CLASS}--out { left:  -22px; }
`;
    document.head.appendChild(s);
}

function removeStyles(): void {
    document.getElementById(STYLE_ID)?.remove();
}

function pickVariant(): Variant {
    return VARIANTS[Math.floor(Math.random() * VARIANTS.length)];
}

function isOutgoing(msg: HTMLElement): boolean {
    if (msg.classList.contains('message--isOut')) return true;
    const bubble = msg.querySelector('[data-bubbles-variant]');
    if (bubble) return bubble.getAttribute('data-bubbles-variant') === 'outgoing';
    return false;
}

function ensurePositioned(msg: HTMLElement): void {
    const cs = getComputedStyle(msg);
    if (cs.position === 'static') msg.style.position = 'relative';
}

function applyToMessage(msg: HTMLElement): boolean {
    if (msg.querySelector(`.${DOT_CLASS}`)) return false;

    ensurePositioned(msg);

    let variant = assignments.get(msg);
    if (!variant) {
        variant = pickVariant();
        assignments.set(msg, variant);
    }

    const out = isOutgoing(msg);
    const dot = document.createElement('span');
    dot.className = `${DOT_CLASS} ${out ? DOT_CLASS + '--out' : DOT_CLASS + '--in'}`;
    dot.textContent = variant.symbol;
    dot.style.background = variant.bg;
    dot.style.color = variant.color;

    msg.appendChild(dot);
    return true;
}

function processAll(): void {
    const msgs = qsa<HTMLElement>(MSG_SEL);
    let added = 0;
    for (const m of msgs) if (applyToMessage(m)) added++;
    if (added > 0) logger.debug(`🎲 Added ${added} message dot(s)`);
}

function processBatch(batch: ObserverBatch): void {
    let added = 0;
    for (const n of batch.addedNodes) {
        if (!(n instanceof Element)) continue;
        if (n.matches(MSG_SEL)) {
            if (applyToMessage(n as HTMLElement)) added++;
        }
        n.querySelectorAll<HTMLElement>(MSG_SEL).forEach(m => {
            if (applyToMessage(m)) added++;
        });
    }
    if (added > 0) logger.debug(`🎲 Added ${added} message dot(s) [batch]`);
}

function removeAll(): void {
    document.querySelectorAll(`.${DOT_CLASS}`).forEach(el => el.remove());
}

export function apply(batch?: ObserverBatch): void {
    if (!storage.getBoolean('messageDots')) { removeAll(); return; }
    if (batch) processBatch(batch);
    else processAll();
}

export function enable(): void {
    if (isEnabled) return;
    isEnabled = true;
    ensureStyles();
    logger.info('🎲 Message dots enabled');
    processAll();
}

export function disable(): void {
    if (!isEnabled) return;
    isEnabled = false;
    removeAll();
    removeStyles();
    logger.info('🎲 Message dots disabled');
}

export function toggle(): boolean {
    const next = !storage.getBoolean('messageDots');
    storage.setBoolean('messageDots', next);
    next ? enable() : disable();
    return next;
}

export function isFeatureEnabled(): boolean { return isEnabled; }

if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', () => { removeAll(); });
}