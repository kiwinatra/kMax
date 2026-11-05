/*
* @author: potemk.in
* @brief: Adds the "kMax | " prefix to the document title.
* @desc: Dedicated MutationObserver on <title> — the centralized observer only
*       watches <body>, so title changes in <head> would be missed.
*/

import { logger } from '../../core/logger';
import { storage } from '../../core/storage';

const PREFIX = 'kMax | ';
const FALLBACK = 'max.ru';
const DATA_KEY = 'kmodOriginalTitle';

let titleObs: MutationObserver | null = null;
let debounceTimer: number | null = null;

function getStoredOriginal(): string | null {
    return document.documentElement.dataset[DATA_KEY] || null;
}

function storeOriginal(t: string): void {
    document.documentElement.dataset[DATA_KEY] = t;
}

function hasPrefix(): boolean {
    return document.title.startsWith(PREFIX);
}

function safeSet(t: string): void {
    if (document.title !== t) document.title = t;
}

function applyTitle(): void {
    if (hasPrefix()) return;
    let original = getStoredOriginal();
    if (!original) { original = document.title; storeOriginal(original); }
    if (original.startsWith(PREFIX)) {
        original = original.slice(PREFIX.length);
        storeOriginal(original);
    }
    safeSet(`${PREFIX}${original}`);
}

function restoreTitle(): void {
    if (!hasPrefix()) return;
    let original = getStoredOriginal() || document.title.slice(PREFIX.length);
    if (!original) original = FALLBACK;
    safeSet(original);
}

function scheduleSync(): void {
    if (debounceTimer !== null) clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        if (!storage.getBoolean('replaceTitle')) return;
        if (!hasPrefix()) applyTitle();
    }, 50);
}

function startObs(): void {
    if (titleObs) return;
    const titleEl = document.querySelector('head > title');
    if (!titleEl) return;
    titleObs = new MutationObserver(scheduleSync);
    titleObs.observe(titleEl, { childList: true, characterData: true, subtree: true });
    logger.debug('📝 Title observer started');
}

function stopObs(): void {
    if (titleObs) { titleObs.disconnect(); titleObs = null; }
    if (debounceTimer !== null) { clearTimeout(debounceTimer); debounceTimer = null; }
}

export function apply(): void {
    if (storage.getBoolean('replaceTitle')) {
        applyTitle();
        startObs();
    } else {
        restoreTitle();
        stopObs();
    }
}

export function enable(): void {
    applyTitle();
    startObs();
    logger.info('📝 Title prefix enabled');
}

export function disable(): void {
    restoreTitle();
    stopObs();
    logger.info('📝 Title prefix disabled');
}

export function toggle(): boolean {
    const next = !storage.getBoolean('replaceTitle');
    storage.setBoolean('replaceTitle', next);
    next ? enable() : disable();
    return next;
}

export function isFeatureEnabled(): boolean { return titleObs !== null; }

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        if (storage.getBoolean('replaceTitle')) startObs();
    }, { once: true });
} else if (storage.getBoolean('replaceTitle')) {
    startObs();
}

if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', stopObs);
}

export default { enable, disable, toggle, apply, startTitleObserver: startObs, stopTitleObserver: stopObs };