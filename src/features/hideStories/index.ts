/*
* @author: potemk.in
* @brief: Hides the stories block in the feed.
* @desc: Pure apply-based feature. Idempotent — no-op if state already matches.
*/

import { logger } from '../../core/logger';
import { storage } from '../../core/storage';
import { qsa } from '../../core/dom';

const SEL = '.storiesStack.svelte-1rr6jx2, .storiesStack';
let isEnabled = false;

function getEls(): HTMLElement[] { return qsa<HTMLElement>(SEL); }

function hideAll(): void {
    let c = 0;
    for (const el of getEls()) if (el.style.display !== 'none') { el.style.display = 'none'; c++; }
    if (c > 0) logger.debug(`📚 Hidden ${c} stories`);
}

function showAll(): void {
    let c = 0;
    for (const el of getEls()) if (el.style.display === 'none') { el.style.display = ''; c++; }
    if (c > 0) logger.debug(`📚 Shown ${c} stories`);
}

export function apply(): void {
    storage.getBoolean('hideStories') ? hideAll() : showAll();
}

export function enable(): void {
    if (isEnabled) return;
    isEnabled = true;
    logger.info('📚 Stories hide enabled');
    hideAll();
}

export function disable(): void {
    if (!isEnabled) return;
    isEnabled = false;
    showAll();
    logger.info('📚 Stories hide disabled');
}

export function toggle(): boolean {
    const next = !storage.getBoolean('hideStories');
    storage.setBoolean('hideStories', next);
    next ? enable() : disable();
    return next;
}

export function isFeatureEnabled(): boolean { return isEnabled; }