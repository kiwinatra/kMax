/*
* @author: potemk.in
* @brief: Hides the user's phone number in the profile.
* @desc: Pure apply-based feature. Idempotent.
*/

import { logger } from '../../core/logger';
import { storage } from '../../core/storage';
import { qsa } from '../../core/dom';

const SEL = '.phone.svelte-6bkz6t, .phone';
let isEnabled = false;

function hideAll(): void {
    let c = 0;
    for (const el of qsa<HTMLElement>(SEL)) if (el.style.display !== 'none') { el.style.display = 'none'; c++; }
    if (c > 0) logger.debug(`📱 Hidden ${c} phone element(s)`);
}

function showAll(): void {
    let c = 0;
    for (const el of qsa<HTMLElement>(SEL)) if (el.style.display === 'none') { el.style.display = ''; c++; }
    if (c > 0) logger.debug(`📱 Shown ${c} phone element(s)`);
}

export function apply(): void {
    storage.getBoolean('hidePhone') ? hideAll() : showAll();
}

export function enable(): void {
    if (isEnabled) return;
    isEnabled = true;
    logger.info('📱 Phone hide enabled');
    hideAll();
}

export function disable(): void {
    if (!isEnabled) return;
    isEnabled = false;
    showAll();
    logger.info('📱 Phone hide disabled');
}

export function toggle(): boolean {
    const next = !storage.getBoolean('hidePhone');
    storage.setBoolean('hidePhone', next);
    next ? enable() : disable();
    return next;
}

export function isFeatureEnabled(): boolean { return isEnabled; }