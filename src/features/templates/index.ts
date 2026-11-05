/*
* @author: potemk.in
* @brief: Quick reply templates triggered by /command in the composer.
* @desc: Pure apply-based feature. Attaches input listener once per composer element via WeakSet.
*/

import { logger } from '../../core/logger';
import { storage } from '../../core/storage';
import { qs } from '../../core/dom';
import { OFFSETS } from '../../offsets';
import { getAllTemplates } from './storage';
import { Template } from './types';

const COMPOSER_SELS = [
    OFFSETS.classes.composerInput,
    '.contenteditable.svelte-1k31az8',
    '.composer [contenteditable="true"]',
    '[contenteditable="true"]',
];

const MODAL_CLASS = 'kmod-template-modal';

let isEnabled = false;
let modalOpen = false;
let modalKeyHandler: ((e: KeyboardEvent) => void) | null = null;
const bound = new WeakSet<HTMLElement>();

function findComposer(): HTMLElement | null {
    for (const s of COMPOSER_SELS) {
        const el = qs<HTMLElement>(s);
        if (el) return el;
    }
    return null;
}

function closeModal(overlay: HTMLElement): void {
    overlay.remove();
    modalOpen = false;
    if (modalKeyHandler) { document.removeEventListener('keydown', modalKeyHandler); modalKeyHandler = null; }
}

function showModal(t: Template): void {
    if (modalOpen) return;
    modalOpen = true;
    document.querySelector(`.${MODAL_CLASS}`)?.remove();

    const overlay = document.createElement('div');
    overlay.className = MODAL_CLASS;
    overlay.style.cssText = `
        position:fixed;inset:0;background:rgba(0,0,0,0.7);display:flex;
        justify-content:center;align-items:center;z-index:9999999;
        backdrop-filter:blur(4px);animation:kmodFadeScale 0.15s ease;
    `;

    const modal = document.createElement('div');
    modal.style.cssText = `
        background:#313338;border-radius:12px;padding:28px 32px;
        max-width:480px;width:90%;box-shadow:0 20px 60px rgba(0,0,0,0.6);
        font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;
        color:#dbdee1;
    `;

    const title = document.createElement('div');
    title.style.cssText = 'font-size:18px;font-weight:700;color:#f2f3f5;margin-bottom:4px;';
    title.textContent = '📝 Шаблон';

    const cmd = document.createElement('div');
    cmd.style.cssText = `
        background:rgba(74,222,128,0.08);border-radius:6px;padding:4px 12px;
        display:inline-block;margin:8px 0 12px 0;font-family:'JetBrains Mono',monospace;
        font-size:14px;font-weight:700;color:#4ade80;
    `;
    cmd.textContent = t.command;

    const text = document.createElement('div');
    text.style.cssText = `
        background:#2b2d31;border-radius:8px;padding:14px 16px;
        margin:12px 0 20px 0;font-size:15px;line-height:1.6;color:#dbdee1;
        border:1px solid #1e1f22;max-height:200px;overflow-y:auto;
        white-space:pre-wrap;word-break:break-word;
    `;
    text.textContent = t.text;

    const btns = document.createElement('div');
    btns.style.cssText = 'display:flex;gap:10px;justify-content:flex-end;';

    const copy = document.createElement('button');
    copy.style.cssText = `
        padding:8px 20px;border-radius:8px;border:none;background:#5865f2;
        color:#fff;font-size:13px;font-weight:600;cursor:pointer;transition:all 0.15s;
    `;
    copy.textContent = '📋 Копировать';
    copy.onmouseenter = () => { copy.style.background = '#4752c4'; };
    copy.onmouseleave = () => { copy.style.background = '#5865f2'; };
    copy.onclick = () => {
        navigator.clipboard.writeText(t.text).then(() => {
            copy.textContent = '✅ Скопировано!';
            setTimeout(() => { copy.textContent = '📋 Копировать'; }, 2000);
        }).catch(() => alert('Не удалось скопировать текст'));
    };

    const close = document.createElement('button');
    close.style.cssText = `
        padding:8px 20px;border-radius:8px;border:none;background:#4e5058;
        color:#f2f3f5;font-size:13px;font-weight:600;cursor:pointer;transition:all 0.15s;
    `;
    close.textContent = 'Закрыть';
    close.onmouseenter = () => { close.style.background = '#6d6f78'; };
    close.onmouseleave = () => { close.style.background = '#4e5058'; };
    close.onclick = () => closeModal(overlay);

    btns.appendChild(copy);
    btns.appendChild(close);
    modal.appendChild(title);
    modal.appendChild(cmd);
    modal.appendChild(text);
    modal.appendChild(btns);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(overlay); });

    modalKeyHandler = (e: KeyboardEvent) => { if (e.key === 'Escape') closeModal(overlay); };
    document.addEventListener('keydown', modalKeyHandler);
}

function processInput(input: HTMLElement): void {
    if (!input || modalOpen) return;
    const text = input.textContent || '';
    if (!text.startsWith('/')) return;
    const m = text.match(/^\/(\w*)/);
    if (!m) return;
    const full = '/' + m[1];
    const t = getAllTemplates().find(x => x.command.toLowerCase() === full.toLowerCase());
    if (t) showModal(t);
}

function onInput(e: Event): void {
    const el = e.target as HTMLElement;
    if (el) processInput(el);
}

function attach(): void {
    const input = findComposer();
    if (!input || bound.has(input)) return;
    input.addEventListener('input', onInput);
    bound.add(input);
}

export function apply(): void {
    if (!storage.getBoolean('templates' as any)) return;
    attach();
}

export function enable(): void {
    if (isEnabled) return;
    isEnabled = true;
    logger.info('📝 Templates enabled');
    attach();
}

export function disable(): void {
    if (!isEnabled) return;
    isEnabled = false;
    document.querySelector(`.${MODAL_CLASS}`)?.remove();
    modalOpen = false;
    if (modalKeyHandler) { document.removeEventListener('keydown', modalKeyHandler); modalKeyHandler = null; }
    const input = findComposer();
    if (input) input.removeEventListener('input', onInput);
    logger.info('📝 Templates disabled');
}

export function toggle(): boolean {
    const next = !storage.getBoolean('templates' as any);
    storage.setBoolean('templates' as any, next);
    next ? enable() : disable();
    return next;
}

export function isFeatureEnabled(): boolean { return isEnabled; }