/*
* @author: potemk.in
* @brief: Hides the "Sign in to Sferum" button in the sidebar.
* @desc: Uses display:none — fully idempotent and reversible.
*/

import { logger } from '../../core/logger';
import { storage } from '../../core/storage';
import { qsa } from '../../core/dom';

const PRIMARY = '.item.svelte-6bkz6t';
const FALLBACK = '.item';
const TEXT = 'Войти в Cферум';
let isEnabled = false;

function isSferum(el: Element): boolean {
    if ((el.textContent?.trim() || '').includes(TEXT)) return true;
    for (const s of el.querySelectorAll('span')) {
        if (s.textContent?.trim().includes(TEXT)) return true;
    }
    return false;
}

function find(): HTMLElement[] {
    const primary = qsa<HTMLElement>(PRIMARY);
    const pool = primary.length > 0 ? primary : qsa<HTMLElement>(FALLBACK);
    return pool.filter(isSferum);
}

function hideAll(): void {
    let c = 0;
    for (const el of find()) if (el.style.display !== 'none') { el.style.display = 'none'; c++; }
    if (c > 0) logger.debug(`🧹 Hidden ${c} Sferum button(s)`);
}

function showAll(): void {
    let c = 0;
    for (const el of find()) if (el.style.display === 'none') { el.style.display = ''; c++; }
    if (c > 0) logger.debug(`♻️ Restored ${c} Sferum button(s)`);
}

export function apply(): void {
    storage.getBoolean('hideSferum') ? hideAll() : showAll();
}

export function enable(): void {
    if (isEnabled) return;
    isEnabled = true;
    logger.info('🧹 Sferum button hide enabled');
    hideAll();
}

export function disable(): void {
    if (!isEnabled) return;
    isEnabled = false;
    showAll();
    logger.info('🧹 Sferum button hide disabled');
}

export function toggle(): boolean {
    const next = !storage.getBoolean('hideSferum');
    storage.setBoolean('hideSferum', next);
    next ? enable() : disable();
    return next;
}

export function isFeatureEnabled(): boolean { return isEnabled; }