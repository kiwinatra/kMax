/*
* @author: potemk.in
* @brief: Shared helpers for settings UI.
* @desc: i18n text updates, switch factory, font select rebuild, tags preview,
*       templates list, one-shot refreshModalUI.
*/

import { getLocale, getCurrentLocale } from '../../locales';
import { storage } from '../../core/storage';
import { systemFonts, googleFonts } from '../../features/changeFont';
import { getAllTags } from '../../features/chatTags/storage';
import { getAllTemplates, removeTemplate } from '../../features/templates/storage';

export function updateAllTexts(root: HTMLElement): void {
    const els = root.querySelectorAll('[data-i18n]');
    for (const el of els) {
        const key = el.getAttribute('data-i18n');
        if (key) {
            const t = getLocale(key as any);
            if (t) el.textContent = t;
        }
    }
}

export function createSwitch(active: boolean, onChange: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.className = `kmod-switch${active ? ' active' : ''}`;
    btn.type = 'button';
    btn.setAttribute('role', 'switch');
    btn.setAttribute('aria-checked', String(active));
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        onChange();
    });
    return btn;
}

export function rebuildFontSelect(select: HTMLSelectElement, keepValue: string): void {
    select.innerHTML = '';
    const groups = [
        { label: 'Системные', fonts: systemFonts },
        { label: 'Google Fonts', fonts: googleFonts },
    ];
    for (const group of groups) {
        const optgroup = document.createElement('optgroup');
        optgroup.label = group.label;
        for (const font of group.fonts) {
            const opt = document.createElement('option');
            opt.value = font.label;
            const loc = getLocale(font.labelKey as any);
            opt.textContent = loc && loc !== font.labelKey ? loc : font.label;
            if (font.label === keepValue) opt.selected = true;
            optgroup.appendChild(opt);
        }
        select.appendChild(optgroup);
    }
}

export function renderTagsPreview(preview: HTMLElement): void {
    const tags = getAllTags();
    preview.innerHTML = '';
    if (tags.length === 0) {
        preview.innerHTML = '<span style="color:rgba(255,255,255,0.2);font-size:13px;">Нет тегов</span>';
        return;
    }
    for (const t of tags) {
        const el = document.createElement('span');
        el.className = 'kmod-tag-preview-item';
        el.style.backgroundColor = t.color;
        el.textContent = t.tagName;
        preview.appendChild(el);
    }
}

export function renderTemplatesList(list: HTMLElement, onAfterDelete?: () => void): void {
    const templates = getAllTemplates();
    list.innerHTML = '';
    if (templates.length === 0) {
        list.innerHTML = '<div style="text-align:center;color:rgba(255,255,255,0.15);padding:8px 0;font-size:13px;">Нет шаблонов</div>';
        return;
    }
    for (const t of templates) {
        const item = document.createElement('div');
        item.className = 'kmod-template-item';
        const cmd = document.createElement('span');
        cmd.className = 'kmod-template-command';
        cmd.textContent = t.command;
        const text = document.createElement('span');
        text.className = 'kmod-template-text';
        text.textContent = t.text;
        const del = document.createElement('button');
        del.className = 'kmod-template-delete';
        del.textContent = '✕';
        del.addEventListener('click', () => {
            if (confirm(`Удалить шаблон "${t.command}"?`)) {
                removeTemplate(t.id);
                renderTemplatesList(list, onAfterDelete);
                onAfterDelete?.();
            }
        });
        item.appendChild(cmd);
        item.appendChild(text);
        item.appendChild(del);
        list.appendChild(item);
    }
}

export function refreshModalUI(root: HTMLElement): void {
    updateAllTexts(root);

    const items = root.querySelectorAll('.kmod-feature-item');
    for (const item of items) {
        const badge = item.querySelector('.status-badge');
        const sw = item.querySelector('.kmod-switch');
        if (badge && sw) {
            const on = sw.classList.contains('active');
            badge.textContent = on ? getLocale('statusEnabled') : getLocale('statusDisabled');
            badge.className = `status-badge ${on ? 'on' : 'off'}`;
        }
    }

    const fontSelect = root.querySelector('.kmod-font-select') as HTMLSelectElement | null;
    if (fontSelect) rebuildFontSelect(fontSelect, fontSelect.value);

    const langSelect = root.querySelector('.kmod-language-row select') as HTMLSelectElement | null;
    if (langSelect) langSelect.value = getCurrentLocale();

    const preview = root.querySelector('.kmod-tags-preview');
    if (preview) renderTagsPreview(preview as HTMLElement);

    const list = root.querySelector('#kmod-templates-list');
    if (list) renderTemplatesList(list as HTMLElement);
}

export function getCurrentFont(): string {
    return storage.get<string>('fontFamily') || 'Inter';
}