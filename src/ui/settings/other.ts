/*
* @author: potemk.in
* @brief: Section builders — chats, about, font selector, section icons.
* @desc: Returns fresh DOM for each section. i18n via data-i18n attributes.
*/

import { CONFIG } from '../../config';
import { getLocale } from '../../locales';
import { storage } from '../../core/storage';
import { openTagManager } from '../../features/chatTags/ui';
import { getAllTags } from '../../features/chatTags/storage';
import { addTemplate, generateTemplateId } from '../../features/templates/storage';
import { setFont, getFontByLabel } from '../../features/changeFont';
import { checkForUpdate } from '../../core/updater';
import { renderTagsPreview, renderTemplatesList, rebuildFontSelect, getCurrentFont } from './utils';

const SECTION_ICONS: Record<string, string> = {
    general: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`,
    security: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>`,
    appearance: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><circle cx="12" cy="12" r="10"/><path d="M12 2a10 10 0 0 1 0 20"/><path d="M12 2a10 10 0 0 0 0 20"/><path d="M2 12h20"/></svg>`,
    media: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><rect x="2" y="2" width="20" height="20" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>`,
    other: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H5.78a1.65 1.65 0 0 0-1.51 1 1.65 1.65 0 0 0 .33 1.82l.56.56a1.65 1.65 0 0 0 2.33 0l.56-.56a1.65 1.65 0 0 0 2.33 0l.56.56a1.65 1.65 0 0 0 2.33 0l.56-.56a1.65 1.65 0 0 0 2.33 0l.56.56a1.65 1.65 0 0 0 2.33 0z"/></svg>`,
    language: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
    about: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
    chats: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 10h.01"/><path d="M12 10h.01"/><path d="M16 10h.01"/></svg>`,
};

export function createSectionIcon(type: string): string {
    return SECTION_ICONS[type] || SECTION_ICONS.other;
}

export function createFontSelector(): HTMLElement {
    const container = document.createElement('div');
    container.className = 'kmod-feature-item';
    container.style.borderTop = '1px solid rgba(255,255,255,0.06)';
    container.style.marginTop = '8px';
    container.style.paddingTop = '12px';
    container.style.flexWrap = 'wrap';

    const info = document.createElement('div');
    info.className = 'info';
    info.style.flex = '1';
    info.style.minWidth = '150px';

    const label = document.createElement('div');
    label.className = 'label';
    label.setAttribute('data-i18n', 'fontFamilyLabel');
    label.textContent = getLocale('fontFamilyLabel');
    info.appendChild(label);

    const desc = document.createElement('div');
    desc.className = 'desc';
    desc.setAttribute('data-i18n', 'fontFamilyDesc');
    desc.textContent = getLocale('fontFamilyDesc');
    info.appendChild(desc);
    container.appendChild(info);

    const wrap = document.createElement('div');
    wrap.className = 'kmod-font-select-wrapper';
    wrap.style.display = 'flex';
    wrap.style.alignItems = 'center';
    wrap.style.marginLeft = '12px';
    wrap.style.flex = '1';
    wrap.style.minWidth = '180px';

    const select = document.createElement('select');
    select.className = 'kmod-font-select';
    select.style.width = '100%';
    rebuildFontSelect(select, getCurrentFont());

    const loadIndicator = document.createElement('span');
    loadIndicator.style.cssText = 'margin-left:10px;font-size:12px;color:rgba(255,255,255,0.2);font-weight:600;display:none;';
    loadIndicator.textContent = '⏳ Загрузка...';

    select.addEventListener('change', async () => {
        const selected = select.value;
        const font = getFontByLabel(selected);
        if (font && 'url' in font) {
            loadIndicator.style.display = 'inline';
            loadIndicator.textContent = '⏳ Загрузка...';
        }
        try {
            await setFont(selected);
            if (font && 'url' in font) {
                loadIndicator.textContent = '✅ Готово';
                setTimeout(() => { loadIndicator.style.display = 'none'; }, 1500);
            }
        } catch {
            loadIndicator.textContent = '❌ Ошибка';
            setTimeout(() => { loadIndicator.style.display = 'none'; }, 2000);
        }
    });

    wrap.appendChild(select);
    wrap.appendChild(loadIndicator);
    container.appendChild(wrap);
    return container;
}

export function createChatsSection(): HTMLElement {
    const section = document.createElement('div');
    section.className = 'kmod-settings-section';
    section.dataset.section = 'chats';

    const header = document.createElement('div');
    header.className = 'section-header';
    const title = document.createElement('h3');
    title.setAttribute('data-i18n', 'sectionChats');
    title.textContent = getLocale('sectionChats');
    header.appendChild(title);
    const subtitle = document.createElement('p');
    subtitle.className = 'subtitle';
    subtitle.setAttribute('data-i18n', 'sectionChatsDesc');
    subtitle.textContent = getLocale('sectionChatsDesc');
    header.appendChild(subtitle);
    section.appendChild(header);

    const tagsLabel = document.createElement('div');
    tagsLabel.style.cssText = 'font-size:14px;font-weight:700;color:#f0f0f0;margin:12px 0 6px;';
    tagsLabel.textContent = '🏷️ Теги для чатов';
    section.appendChild(tagsLabel);

    const manage = document.createElement('button');
    manage.style.cssText = 'background:rgba(74,222,128,0.08);border:1px solid rgba(74,222,128,0.15);color:#4ade80;padding:10px 18px;border-radius:10px;cursor:pointer;font-size:14px;font-weight:700;width:100%;transition:all 0.2s;';
    manage.textContent = '🏷️ Управление тегами';
    manage.onclick = () => openTagManager();
    section.appendChild(manage);

    const preview = document.createElement('div');
    preview.className = 'kmod-tags-preview';
    renderTagsPreview(preview);
    section.appendChild(preview);

    const divider = document.createElement('hr');
    divider.style.cssText = 'border:none;border-top:1px solid rgba(255,255,255,0.04);margin:8px 0 12px;';
    section.appendChild(divider);

    const templatesLabel = document.createElement('div');
    templatesLabel.style.cssText = 'font-size:14px;font-weight:700;color:#f0f0f0;margin-bottom:2px;';
    templatesLabel.textContent = '📝 Шаблоны ответов';
    section.appendChild(templatesLabel);

    const templatesDesc = document.createElement('p');
    templatesDesc.style.cssText = 'font-size:12px;color:rgba(255,255,255,0.25);margin:0 0 8px;';
    templatesDesc.textContent = 'Быстрые ответы через /команда в поле ввода';
    section.appendChild(templatesDesc);

    const list = document.createElement('div');
    list.id = 'kmod-templates-list';
    list.style.cssText = 'margin-bottom:8px;max-height:150px;overflow-y:auto;';
    renderTemplatesList(list);
    section.appendChild(list);

    const form = document.createElement('div');
    form.className = 'kmod-template-form';
    form.style.display = 'none';

    const cmdInput = document.createElement('input');
    cmdInput.placeholder = '/команда';
    cmdInput.style.cssText = 'flex:1;min-width:100px;padding:8px 12px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.06);border-radius:8px;color:#f0f0f0;font-size:13px;outline:none;';
    form.appendChild(cmdInput);

    const textInput = document.createElement('input');
    textInput.placeholder = 'Текст ответа';
    textInput.style.cssText = 'flex:2;min-width:150px;padding:8px 12px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.06);border-radius:8px;color:#f0f0f0;font-size:13px;outline:none;';
    form.appendChild(textInput);

    const formBtns = document.createElement('div');
    formBtns.style.cssText = 'display:flex;gap:8px;width:100%;';

    const saveBtn = document.createElement('button');
    saveBtn.textContent = 'Сохранить';
    saveBtn.style.cssText = 'flex:1;padding:8px 16px;background:#4ade80;border:none;border-radius:8px;color:#0a0a0f;font-weight:700;font-size:13px;cursor:pointer;';
    saveBtn.onclick = () => {
        const cmd = cmdInput.value.trim();
        const txt = textInput.value.trim();
        if (!cmd || !txt) { alert('Заполните оба поля'); return; }
        if (!cmd.startsWith('/')) { alert('Команда должна начинаться с /'); return; }
        addTemplate({ id: generateTemplateId(), command: cmd, text: txt, createdAt: Date.now() });
        cmdInput.value = '';
        textInput.value = '';
        form.style.display = 'none';
        renderTemplatesList(list);
    };
    formBtns.appendChild(saveBtn);

    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = 'Отмена';
    cancelBtn.style.cssText = 'padding:8px 16px;background:transparent;border:1px solid rgba(255,255,255,0.06);border-radius:8px;color:rgba(255,255,255,0.3);font-weight:600;font-size:13px;cursor:pointer;';
    cancelBtn.onclick = () => {
        form.style.display = 'none';
        cmdInput.value = '';
        textInput.value = '';
    };
    formBtns.appendChild(cancelBtn);
    form.appendChild(formBtns);
    section.appendChild(form);

    const addBtn = document.createElement('button');
    addBtn.textContent = '+ Добавить шаблон';
    addBtn.style.cssText = 'background:rgba(255,255,255,0.04);border:1px dashed rgba(255,255,255,0.1);color:rgba(255,255,255,0.3);padding:8px 16px;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600;width:100%;transition:all 0.2s;';
    addBtn.onclick = () => {
        form.style.display = form.style.display === 'none' ? 'flex' : 'none';
        if (form.style.display === 'flex') cmdInput.focus();
    };
    section.appendChild(addBtn);
    return section;
}

export function createAboutSection(): HTMLElement {
    const section = document.createElement('div');
    section.className = 'kmod-settings-section';
    section.dataset.section = 'about';

    const header = document.createElement('div');
    header.className = 'section-header';
    const title = document.createElement('h3');
    title.setAttribute('data-i18n', 'sectionAbout');
    title.textContent = getLocale('sectionAbout');
    header.appendChild(title);
    const subtitle = document.createElement('p');
    subtitle.className = 'subtitle';
    subtitle.setAttribute('data-i18n', 'sectionAboutDesc');
    subtitle.textContent = getLocale('sectionAboutDesc');
    header.appendChild(subtitle);
    section.appendChild(header);

    const content = document.createElement('div');
    content.className = 'kmod-about-content';
    content.innerHTML = `
        <div class="name">${CONFIG.name}</div>
        <div class="version">${getLocale('aboutVersion')}: ${CONFIG.version}</div>
        <div class="author">${getLocale('aboutAuthor')}: ${CONFIG.author}</div>
        <div class="kmod-about-divider"></div>
        <div class="desc">${getLocale('aboutDescription')}</div>
    `;
    section.appendChild(content);

    const updateBtn = document.createElement('button');
    updateBtn.className = 'btn-check-updates';
    updateBtn.setAttribute('data-i18n', 'checkUpdatesButton');
    updateBtn.textContent = getLocale('checkUpdatesButton');
    updateBtn.style.cssText = 'margin-top:16px;padding:10px 18px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);color:#f0f0f0;border-radius:10px;cursor:pointer;font-size:14px;font-weight:700;width:100%;transition:all .2s;';

    updateBtn.addEventListener('click', async () => {
        const original = getLocale('checkUpdatesButton');
        updateBtn.disabled = true;
        updateBtn.textContent = getLocale('checkUpdatesChecking');

        const hasUpdate = await checkForUpdate();
        if (hasUpdate === null) {
            updateBtn.textContent = getLocale('checkUpdatesFailed');
            setTimeout(() => {
                updateBtn.textContent = original;
                updateBtn.disabled = false;
            }, 2000);
            return;
        }
        if (!hasUpdate) {
            updateBtn.textContent = getLocale('checkUpdatesUpToDate');
            setTimeout(() => {
                updateBtn.textContent = original;
                updateBtn.disabled = false;
            }, 2000);
            return;
        }

        const force = (window as any).__kmaxForceUpdate;
        updateBtn.textContent = getLocale('checkUpdatesAvailable');
        if (typeof force === 'function') {
            force();
            setTimeout(() => location.reload(), 3000);
            return;
        }
        setTimeout(() => {
            updateBtn.textContent = getLocale('checkUpdatesNoLoader');
            setTimeout(() => {
                updateBtn.textContent = original;
                updateBtn.disabled = false;
            }, 2500);
        }, 1500);
    });

    section.appendChild(updateBtn);
    return section;
}

export function createLanguageSection(): HTMLElement {
    const section = document.createElement('div');
    section.className = 'kmod-settings-section';
    section.dataset.section = 'language';

    const header = document.createElement('div');
    header.className = 'section-header';
    const title = document.createElement('h3');
    title.setAttribute('data-i18n', 'sectionLanguage');
    title.textContent = getLocale('sectionLanguage');
    header.appendChild(title);
    const subtitle = document.createElement('p');
    subtitle.className = 'subtitle';
    subtitle.setAttribute('data-i18n', 'sectionLanguageDesc');
    subtitle.textContent = getLocale('sectionLanguageDesc');
    header.appendChild(subtitle);
    section.appendChild(header);

    const row = document.createElement('div');
    row.className = 'kmod-language-row';

    const label = document.createElement('label');
    label.setAttribute('data-i18n', 'languageLabel');
    label.textContent = getLocale('languageLabel');
    row.appendChild(label);

    const select = document.createElement('select');
    const ruOpt = document.createElement('option');
    ruOpt.value = 'ru';
    ruOpt.textContent = getLocale('languageRu');
    select.appendChild(ruOpt);
    const enOpt = document.createElement('option');
    enOpt.value = 'en';
    enOpt.textContent = getLocale('languageEn');
    select.appendChild(enOpt);
    select.value = getLocale('languageRu') === 'Русский' ? 'ru' : 'en';

    row.appendChild(select);
    section.appendChild(row);
    return section;
}