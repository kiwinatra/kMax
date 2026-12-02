/*
* @author: potemk.in
* @brief: Chess.com-style move evaluation badge next to every message (Rated Chats).
* @desc: Incoming → badge on the right of the bubble. Outgoing → badge on the left.
*       Every message gets a deterministic rating (Brilliant / Great / Best /
*       Good / Book / Inaccuracy / Mistake / Blunder) derived from a stable key
*       (message id → bubble id → text), cached in a persistent Map so the
*       rating survives element re-renders (Svelte re-mount, virtual list, etc.).
*/

import { logger } from '../../core/logger';
import { storage } from '../../core/storage';
import { qsa } from '../../core/dom';
import { ObserverBatch } from '../../core/observer';

const DOT_CLASS = 'kmod-msg-dot';
const STYLE_ID = 'kmod-msg-dot-styles';

const MSG_SEL = '.message.svelte-1htnb3l, .message';

const ID_ATTRS = ['data-message-id', 'data-msg-id', 'data-id', 'id'];

const MAX_CACHE = 5000;

type Rating = {
    id: string;
    symbol: string;
    label: string;
    color: string;
    bg: string;
    weight: number;
};

// Палитра и символы как у оценок ходов на chess.com
const RATINGS: Rating[] = [
    { id: 'brilliant',  symbol: '!!', label: 'Блестяще',   color: '#ffffff', bg: '#1baca6', weight:  3 },
    { id: 'great',      symbol: '!',  label: 'Отлично',    color: '#ffffff', bg: '#5b8baf', weight:  7 },
    { id: 'best',       symbol: '★',  label: 'Лучший',     color: '#ffffff', bg: '#81b64c', weight: 25 },
    { id: 'good',       symbol: '✓',  label: 'Хорошо',     color: '#ffffff', bg: '#95bb4a', weight: 30 },
    { id: 'book',       symbol: '📖', label: 'Дебют',      color: '#ffffff', bg: '#a88865', weight:  5 },
    { id: 'inaccuracy', symbol: '?!', label: 'Неточность', color: '#0f172a', bg: '#f7c631', weight: 15 },
    { id: 'mistake',    symbol: '?',  label: 'Ошибка',     color: '#0f172a', bg: '#e58f2a', weight: 10 },
    { id: 'blunder',    symbol: '??', label: 'Зевок',      color: '#ffffff', bg: '#ca3431', weight:  5 },
];

const TOTAL_WEIGHT = RATINGS.reduce((s, r) => s + r.weight, 0);

// Persistent rating cache — survives element re-renders.
const ratingCache = new Map<string, Rating>();

// Fast path: same element instance → same rating.
const assignments = new WeakMap<HTMLElement, Rating>();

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
    width: 20px;
    height: 20px;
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
    pointer-events: auto;
    cursor: help;
    z-index: 5;
    box-shadow:
        0 1px 3px rgba(0,0,0,0.35),
        inset 0 0 0 1px rgba(255,255,255,0.15);
    animation: kmod-msg-dot-pop 140ms ease-out;
}
.${DOT_CLASS}--in  { right: -26px; }
.${DOT_CLASS}--out { left:  -26px; }
@keyframes kmod-msg-dot-pop {
    from { transform: translateY(-50%) scale(0.55); opacity: 0; }
    to   { transform: translateY(-50%) scale(1);    opacity: 1; }
}
`;
    document.head.appendChild(s);
}

function removeStyles(): void {
    document.getElementById(STYLE_ID)?.remove();
}

function hashString(s: string): number {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

function pickRating(seed: number): Rating {
    let x = seed % TOTAL_WEIGHT;
    for (const r of RATINGS) {
        if (x < r.weight) return r;
        x -= r.weight;
    }
    return RATINGS[0];
}

function isOutgoing(msg: HTMLElement): boolean {
    if (msg.classList.contains('message--isOut')) return true;
    const bubble = msg.querySelector('[data-bubbles-variant]');
    if (bubble) return bubble.getAttribute('data-bubbles-variant') === 'outgoing';
    return false;
}

function getStableKey(msg: HTMLElement): string | null {
    // 1. ID на самом сообщении
    for (const a of ID_ATTRS) {
        const v = msg.getAttribute(a);
        if (v) return `m:${v}`;
    }
    // 2. ID на bubble-ребёнке
    const bubble = msg.querySelector('[data-bubbles-variant]');
    if (bubble) {
        for (const a of ID_ATTRS) {
            const v = bubble.getAttribute(a);
            if (v) return `b:${v}`;
        }
    }
    // 3. ID на ближайшем контейнере (виртуальный список и т.п.)
    const row = msg.closest('[data-message-id], [data-msg-id]');
    if (row) {
        for (const a of ID_ATTRS) {
            const v = row.getAttribute(a);
            if (v) return `r:${v}`;
        }
    }
    return null;
}

function textKey(msg: HTMLElement): string {
    // Фолбэк: направление + текст. Стабильно, пока не меняется сам текст.
    const text = (msg.textContent ?? '').trim();
    return `t:${isOutgoing(msg) ? 'o' : 'i'}:${text}`;
}

function ratingFor(msg: HTMLElement): Rating {
    // Fast path — в пределах жизни одного элемента
    let r = assignments.get(msg);
    if (r) return r;

    const key = getStableKey(msg) ?? textKey(msg);
    r = ratingCache.get(key);

    if (!r) {
        // Детерминированно от ключа, никакого Math.random()
        r = pickRating(hashString(key));

        // Простая эвикция, чтобы Map не рос бесконечно
        if (ratingCache.size >= MAX_CACHE) {
            const first = ratingCache.keys().next().value;
            if (first !== undefined) ratingCache.delete(first);
        }
        ratingCache.set(key, r);
    }

    assignments.set(msg, r);
    return r;
}

function ensurePositioned(msg: HTMLElement): void {
    const cs = getComputedStyle(msg);
    if (cs.position === 'static') msg.style.position = 'relative';
}

function applyToMessage(msg: HTMLElement): boolean {
    if (msg.querySelector(`.${DOT_CLASS}`)) return false;

    ensurePositioned(msg);

    const rating = ratingFor(msg);
    const out = isOutgoing(msg);

    const dot = document.createElement('span');
    dot.className = `${DOT_CLASS} ${out ? DOT_CLASS + '--out' : DOT_CLASS + '--in'}`;
    dot.textContent = rating.symbol;
    dot.title = rating.label;
    dot.setAttribute('aria-label', rating.label);
    dot.dataset.kmodRating = rating.id;
    dot.style.background = rating.bg;
    dot.style.color = rating.color;
    if (rating.id === 'book') dot.style.fontSize = '11px';

    msg.appendChild(dot);
    return true;
}

function processAll(): void {
    const msgs = qsa<HTMLElement>(MSG_SEL);
    let added = 0;
    for (const m of msgs) if (applyToMessage(m)) added++;
    if (added > 0) logger.debug(`♟️ Rated ${added} message(s)`);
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
    if (added > 0) logger.debug(`♟️ Rated ${added} message(s) [batch]`);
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
    logger.info('♟️ Rated Chats enabled');
    processAll();
}

export function disable(): void {
    if (!isEnabled) return;
    isEnabled = false;
    removeAll();
    removeStyles();
    logger.info('♟️ Rated Chats disabled');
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