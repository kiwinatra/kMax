/*
* @author: potemk.in
* @brief: Applies colored tags to chats based on their title.
* @desc: Pure apply-based feature. Idempotent via WeakSet + per-container check.
*/

import { logger } from '../../core/logger';
import { qsa } from '../../core/dom';
import { OFFSETS } from '../../offsets';
import { getChatTags, getTagByChatName, saveChatTags } from './storage';
import { ChatTag } from './types';

let isEnabled = false;
let processed = new WeakSet<HTMLElement>();

const CHAT_SELS = [
    OFFSETS.classes.chatItem,
    '.wrapper.svelte-q2jdqb',
    '.cell.svelte-q2jdqb',
];

const TITLE_SELS = [
    OFFSETS.classes.chatItemTitle,
    '.cell .title.svelte-q2jdqb .text.svelte-1riu5uh',
    '.cell .title .text',
    '.title .text',
];

const CONTAINER_SELS = [
    '.cell .title.svelte-q2jdqb',
    '.cell .title',
    '.title',
];

function findChats(): HTMLElement[] {
    for (const s of CHAT_SELS) {
        const els = qsa<HTMLElement>(s);
        if (els.length > 0) return els;
    }
    return [];
}

function getTitle(el: HTMLElement): string {
    for (const s of TITLE_SELS) {
        const t = el.querySelector(s);
        if (t) return t.textContent?.trim() || '';
    }
    const t = el.querySelector('.title');
    return t ? t.textContent?.trim() || '' : '';
}

function getContainer(el: HTMLElement): HTMLElement | null {
    for (const s of CONTAINER_SELS) {
        const c = el.querySelector<HTMLElement>(s);
        if (c) return c;
    }
    return null;
}

function makeTag(tag: ChatTag): HTMLElement {
    const el = document.createElement('span');
    el.className = 'kmod-chat-tag';
    el.style.cssText = `
        display:inline-block;font-size:10px;font-weight:700;color:#fff;
        background:${tag.color};padding:2px 10px;border-radius:12px;
        margin-left:8px;letter-spacing:0.3px;text-transform:uppercase;
        vertical-align:middle;line-height:18px;user-select:none;flex-shrink:0;
        box-shadow:0 2px 8px rgba(0,0,0,0.15);
    `;
    el.textContent = tag.tagName;
    el.title = `Тег: ${tag.tagName}\nЧат: ${tag.chatName}`;
    return el;
}

function applyTag(chat: HTMLElement): boolean {
    if (processed.has(chat)) return false;
    const title = getTitle(chat);
    if (!title) return false;
    const tag = getTagByChatName(title);
    if (!tag) return false;
    const container = getContainer(chat);
    if (!container) return false;
    if (container.querySelector('.kmod-chat-tag')) { processed.add(chat); return false; }
    container.appendChild(makeTag(tag));
    processed.add(chat);
    logger.debug(`🏷️ Tag "${tag.tagName}" applied to: ${title}`);
    return true;
}

function processPage(): void {
    const s = getChatTags();
    if (!s.enabled || s.tags.length === 0) return;
    const chats = findChats();
    if (chats.length === 0) return;
    let applied = 0;
    for (const c of chats) if (applyTag(c)) applied++;
    if (applied > 0) logger.debug(`🏷️ Applied ${applied} chat tags`);
}

function removeAll(): void {
    document.querySelectorAll('.kmod-chat-tag').forEach(e => e.remove());
    processed = new WeakSet();
}

export function apply(): void {
    if (!getChatTags().enabled) { removeAll(); return; }
    processPage();
}

export function enable(): void {
    if (isEnabled) return;
    isEnabled = true;
    const s = getChatTags();
    if (!s.enabled) { s.enabled = true; saveChatTags(s); }
    logger.info('🏷️ Chat tags enabled');
    processPage();
}

export function disable(): void {
    if (!isEnabled) return;
    isEnabled = false;
    const s = getChatTags();
    if (s.enabled) { s.enabled = false; saveChatTags(s); }
    removeAll();
    logger.info('🏷️ Chat tags disabled');
}

export function toggle(): boolean {
    const s = getChatTags();
    const next = !s.enabled;
    s.enabled = next;
    saveChatTags(s);
    next ? enable() : disable();
    return next;
}

export function isFeatureEnabled(): boolean { return isEnabled; }

if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', () => { processed = new WeakSet(); });
}