/*
* @author: potemk.in
* @brief: Tag manager modal — create, edit, delete, list chat tags.
* @desc: No innerHTML injection for user text. CSS classes over inline styles.
*/

import { createElement } from '../../core/dom';
import { logger } from '../../core/logger';
import { getAllTags, addTag, updateTag, removeTag, generateTagId } from './storage';
import { ChatTag } from './types';

const COLORS = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16'];
const OVERLAY = 'kmod-tag-manager-overlay';
const FORM = 'kmod-tag-form';
const STYLE_ID = 'kmod-tag-manager-styles';

const CSS = `
.${OVERLAY}{position:fixed;inset:0;background:rgba(10,10,15,0.85);display:flex;justify-content:center;align-items:center;z-index:999999;backdrop-filter:blur(8px);animation:kmodTagFade 0.2s ease}
@keyframes kmodTagFade{from{opacity:0}to{opacity:1}}
.kmod-tag-manager-modal{background:#0a0a0f;border-radius:24px;padding:32px;max-width:600px;width:92%;max-height:80vh;overflow-y:auto;border:1px solid rgba(255,255,255,0.04);box-shadow:0 40px 120px rgba(0,0,0,0.8);color:#f0f0f0;font-family:'Inter',-apple-system,sans-serif}
.kmod-tag-manager-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:24px}
.kmod-tag-manager-title{font-size:24px;font-weight:900;margin:0;letter-spacing:-0.5px}
.kmod-tag-manager-close{background:transparent;border:1px solid rgba(255,255,255,0.06);color:rgba(255,255,255,0.3);width:36px;height:36px;border-radius:50%;cursor:pointer;font-size:18px;transition:all 0.2s}
.kmod-tag-manager-close:hover{color:#fff;border-color:rgba(255,255,255,0.15)}
.kmod-tag-list{margin-bottom:20px;max-height:300px;overflow-y:auto}
.kmod-tag-empty{text-align:center;color:rgba(255,255,255,0.2);padding:40px 0;font-size:14px}
.kmod-tag-item{display:flex;align-items:center;justify-content:space-between;padding:12px 16px;margin-bottom:8px;background:rgba(255,255,255,0.02);border-radius:12px;border:1px solid rgba(255,255,255,0.03);transition:background 0.2s}
.kmod-tag-item:hover{background:rgba(255,255,255,0.04)}
.kmod-tag-item-info{display:flex;align-items:center;gap:12px;flex:1;min-width:0}
.kmod-tag-color-dot{width:12px;height:12px;border-radius:50%;flex-shrink:0}
.kmod-tag-item-text{display:flex;flex-direction:column;min-width:0}
.kmod-tag-item-name{font-weight:700;font-size:14px;color:#f0f0f0}
.kmod-tag-item-chat{font-size:12px;color:rgba(255,255,255,0.3)}
.kmod-tag-item-actions{display:flex;gap:6px}
.kmod-tag-icon-btn{background:transparent;border:none;color:rgba(255,255,255,0.2);cursor:pointer;padding:4px 8px;border-radius:6px;font-size:12px;transition:color 0.2s}
.kmod-tag-icon-btn:hover{color:rgba(255,255,255,0.6)}
.kmod-tag-icon-btn.danger:hover{color:#ef4444}
.kmod-tag-add-btn{background:rgba(255,255,255,0.06);border:1px dashed rgba(255,255,255,0.15);color:rgba(255,255,255,0.5);padding:12px 20px;border-radius:12px;cursor:pointer;font-size:14px;font-weight:600;width:100%;transition:all 0.2s}
.kmod-tag-add-btn:hover{background:rgba(255,255,255,0.08);border-color:rgba(255,255,255,0.25)}
.${FORM}{background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:16px;margin-bottom:16px}
.kmod-tag-form-label{display:block;font-size:12px;font-weight:600;color:rgba(255,255,255,0.3);margin-bottom:4px;text-transform:uppercase;letter-spacing:0.5px}
.kmod-tag-form-input{width:100%;padding:10px 14px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.06);border-radius:8px;color:#f0f0f0;font-size:14px;outline:none;box-sizing:border-box;transition:border-color 0.2s;margin-bottom:10px}
.kmod-tag-form-input:focus{border-color:rgba(255,255,255,0.15)}
.kmod-tag-color-grid{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.kmod-tag-color-btn{width:32px;height:32px;border-radius:50%;border:2px solid transparent;cursor:pointer;transition:all 0.2s;padding:0}
.kmod-tag-color-btn.selected{border-color:rgba(255,255,255,0.5)}
.kmod-tag-form-actions{display:flex;gap:8px;margin-top:4px}
.kmod-tag-save-btn{flex:1;padding:10px;background:#4ade80;border:none;border-radius:8px;color:#0a0a0f;font-weight:700;font-size:14px;cursor:pointer;transition:background 0.2s}
.kmod-tag-save-btn:hover{background:#34d399}
.kmod-tag-cancel-btn{padding:10px 20px;background:transparent;border:1px solid rgba(255,255,255,0.06);border-radius:8px;color:rgba(255,255,255,0.3);font-weight:600;font-size:14px;cursor:pointer;transition:color 0.2s}
.kmod-tag-cancel-btn:hover{color:rgba(255,255,255,0.6)}
`;

let overlayEl: HTMLDivElement | null = null;

function ensureStyles(): void {
    if (document.getElementById(STYLE_ID)) return;
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
}

function randomColor(): string { return COLORS[Math.floor(Math.random() * COLORS.length)]; }

function makeInput(ph: string): HTMLInputElement {
    const i = createElement('input', { className: 'kmod-tag-form-input' }) as HTMLInputElement;
    i.type = 'text';
    i.placeholder = ph;
    return i;
}

function makeLabel(t: string): HTMLLabelElement {
    const l = document.createElement('label');
    l.className = 'kmod-tag-form-label';
    l.textContent = t;
    return l;
}

interface FormCB { onSave: () => void; onCancel: () => void; }

function createForm(existing: ChatTag | null, cb: FormCB): HTMLElement {
    const isEdit = existing !== null;
    let color = existing?.color ?? randomColor();

    const form = document.createElement('div');
    form.className = FORM;

    form.appendChild(makeLabel('Имя чата'));
    const chatIn = makeInput('Например: Анна');
    if (existing) chatIn.value = existing.chatName;
    form.appendChild(chatIn);

    form.appendChild(makeLabel('Название тега'));
    const tagIn = makeInput('Например: Работа');
    if (existing) tagIn.value = existing.tagName;
    form.appendChild(tagIn);

    form.appendChild(makeLabel('Цвет'));
    const grid = document.createElement('div');
    grid.className = 'kmod-tag-color-grid';
    const btns: HTMLButtonElement[] = [];
    for (const c of COLORS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'kmod-tag-color-btn';
        b.style.background = c;
        if (c === color) b.classList.add('selected');
        b.addEventListener('click', () => {
            color = c;
            for (const x of btns) x.classList.remove('selected');
            b.classList.add('selected');
        });
        btns.push(b);
        grid.appendChild(b);
    }
    form.appendChild(grid);

    const actions = document.createElement('div');
    actions.className = 'kmod-tag-form-actions';

    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'kmod-tag-save-btn';
    save.textContent = isEdit ? '💾 Сохранить' : '➕ Добавить';
    save.addEventListener('click', () => {
        const chat = chatIn.value.trim();
        const tag = tagIn.value.trim();
        if (!chat || !tag) { alert('Заполните все поля!'); return; }
        if (isEdit && existing) updateTag(existing.id, { chatName: chat, tagName: tag, color });
        else addTag({ id: generateTagId(), chatName: chat, tagName: tag, color, createdAt: Date.now() });
        cb.onSave();
    });

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'kmod-tag-cancel-btn';
    cancel.textContent = 'Отмена';
    cancel.addEventListener('click', cb.onCancel);

    actions.appendChild(save);
    actions.appendChild(cancel);
    form.appendChild(actions);
    return form;
}

function createItem(tag: ChatTag, onChanged: () => void): HTMLElement {
    const item = document.createElement('div');
    item.className = 'kmod-tag-item';

    const info = document.createElement('div');
    info.className = 'kmod-tag-item-info';

    const dot = document.createElement('span');
    dot.className = 'kmod-tag-color-dot';
    dot.style.background = tag.color;

    const text = document.createElement('div');
    text.className = 'kmod-tag-item-text';
    const name = document.createElement('span');
    name.className = 'kmod-tag-item-name';
    name.textContent = tag.tagName;
    const chat = document.createElement('span');
    chat.className = 'kmod-tag-item-chat';
    chat.textContent = `Чат: ${tag.chatName}`;
    text.appendChild(name);
    text.appendChild(chat);
    info.appendChild(dot);
    info.appendChild(text);

    const actions = document.createElement('div');
    actions.className = 'kmod-tag-item-actions';

    const edit = document.createElement('button');
    edit.className = 'kmod-tag-icon-btn';
    edit.textContent = '✏️';
    edit.addEventListener('click', () => {
        document.querySelectorAll(`.${FORM}`).forEach(f => f.remove());
        const form = createForm(tag, {
            onSave: () => { form.remove(); onChanged(); },
            onCancel: () => form.remove(),
        });
        item.parentElement?.insertBefore(form, item);
    });

    const del = document.createElement('button');
    del.className = 'kmod-tag-icon-btn danger';
    del.textContent = '🗑️';
    del.addEventListener('click', () => {
        if (!confirm(`Удалить тег "${tag.tagName}"?`)) return;
        removeTag(tag.id);
        onChanged();
    });

    actions.appendChild(edit);
    actions.appendChild(del);
    item.appendChild(info);
    item.appendChild(actions);
    return item;
}

function renderList(container: HTMLElement): void {
    const tags = getAllTags();
    container.innerHTML = '';
    if (tags.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'kmod-tag-empty';
        empty.textContent = 'Нет тегов. Создайте первый!';
        container.appendChild(empty);
        return;
    }
    const onChanged = (): void => renderList(container);
    for (const t of tags) container.appendChild(createItem(t, onChanged));
}

function closeModal(): void {
    if (overlayEl) { overlayEl.remove(); overlayEl = null; }
}

export function openTagManager(): void {
    if (overlayEl) closeModal();
    ensureStyles();

    const overlay = document.createElement('div');
    overlay.className = OVERLAY;

    const modal = document.createElement('div');
    modal.className = 'kmod-tag-manager-modal';

    const header = document.createElement('div');
    header.className = 'kmod-tag-manager-header';

    const title = document.createElement('h2');
    title.className = 'kmod-tag-manager-title';
    title.textContent = '🏷️ Теги чатов';

    const close = document.createElement('button');
    close.className = 'kmod-tag-manager-close';
    close.textContent = '✕';
    close.addEventListener('click', closeModal);

    header.appendChild(title);
    header.appendChild(close);

    const list = document.createElement('div');
    list.className = 'kmod-tag-list';

    const add = document.createElement('button');
    add.className = 'kmod-tag-add-btn';
    add.textContent = '+ Добавить тег';
    add.addEventListener('click', () => {
        document.querySelectorAll(`.${FORM}`).forEach(f => f.remove());
        const form = createForm(null, {
            onSave: () => { form.remove(); renderList(list); },
            onCancel: () => form.remove(),
        });
        modal.insertBefore(form, add);
    });

    modal.appendChild(header);
    modal.appendChild(list);
    modal.appendChild(add);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    overlayEl = overlay;

    overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });
    renderList(list);
    logger.debug('🏷️ Tag manager opened');
}

if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', closeModal);
}