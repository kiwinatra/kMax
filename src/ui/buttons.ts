/*
* @author: potemk.in
* @brief: Settings button in sidebar next to native settings tab.
* @desc: Subscribes to centralized observer without selector filter — Svelte
*       re-creates .settingsTab with new hash class on navigation. Idempotent.
*/

import { createElement } from '../core/dom';
import { logger } from '../core/logger';
import { openSettingsModal } from './settingsModal';
import { getLocale } from '../locales';
import { createSettingsIcon, createChevronIcon } from './icons';
import { watchDOM } from '../core/observer';

const BTN_CLASS = 'kmod-settings-btn';
const HEADER_ID = 'aside-header-title';
const CONTAINER_SEL = '.settingsTab.svelte-6bkz6t';
const CONTAINER_FALLBACK = '.settingsTab';
const HEADER_TEXTS = ['Settings', 'Настройки'];

let unwatch: (() => void) | null = null;
let isCreating = false;
let attachedContainer: Element | null = null;

function getContainer(): Element | null {
    const header = document.getElementById(HEADER_ID);
    if (!header) return null;
    if (!HEADER_TEXTS.includes(header.textContent?.trim() || '')) return null;
    return document.querySelector(CONTAINER_SEL) || document.querySelector(CONTAINER_FALLBACK);
}

function wrapIcon(icon: SVGSVGElement, cls: string): HTMLSpanElement {
    const wrap = createElement('span', { className: cls });
    icon.style.width = '24px';
    icon.style.height = '24px';
    icon.style.display = 'block';
    wrap.appendChild(icon);
    return wrap;
}

export function createSettingsButton(): boolean {
    if (isCreating) return false;
    isCreating = true;
    try {
        const container = getContainer();
        if (!container) return false;
        const existing = container.querySelector(`.${BTN_CLASS}`);
        if (existing && existing.parentElement === container) {
            attachedContainer = container;
            return false;
        }
        if (existing) existing.remove();

        const button = createElement('button', {
            className: `item svelte-6bkz6t ${BTN_CLASS}`,
            events: {
                click: () => {
                    logger.info('Settings button clicked');
                    openSettingsModal();
                },
            },
        });

        const left = wrapIcon(createSettingsIcon(), 'itemIcon svelte-6bkz6t');
        const text = document.createTextNode(` ${getLocale('settingsTitle')} `);
        const right = wrapIcon(createChevronIcon(), 'icon svelte-6bkz6t');

        button.appendChild(left);
        button.appendChild(text);
        button.appendChild(right);
        container.appendChild(button);
        attachedContainer = container;
        logger.debug('Settings button created');
        return true;
    } catch (e) {
        logger.error('Failed to create settings button:', e);
        return false;
    } finally {
        isCreating = false;
    }
}

function isAttached(): boolean {
    if (!attachedContainer || !attachedContainer.isConnected) return false;
    const container = getContainer();
    if (!container || container !== attachedContainer) return false;
    const btn = container.querySelector(`.${BTN_CLASS}`);
    return !!btn && btn.parentElement === container;
}

export function ensureButtons(): void {
    if (isAttached()) return;
    createSettingsButton();
}

export function removeButtons(): void {
    const container = getContainer();
    if (!container) return;
    container.querySelectorAll(`.${BTN_CLASS}`).forEach(b => b.remove());
    attachedContainer = null;
    logger.debug('Buttons removed');
}

export function waitForSettingsAndCreateButtons(): void {
    if (unwatch) return;
    unwatch = watchDOM(() => { ensureButtons(); });
    ensureButtons();
}

export function stopWaitingForSettings(): void {
    if (unwatch) { unwatch(); unwatch = null; }
    logger.debug('Stopped waiting for settings container');
}

if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', () => { stopWaitingForSettings(); });
}