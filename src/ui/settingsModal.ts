/*
* @author: potemk.in
* @brief: Settings modal — sections, feature toggles, language, font, chats, about.
* @desc: Builds modal DOM once. Locale changes go through refreshModalUI.
*       Reset clears registry enabled-cache before reload.
*/

import { storage } from '../core/storage';
import { getLocale, setLocale, onLocaleChange, getCurrentLocale } from '../locales';
import { FEATURES, toggleFeature, isFeatureEnabled, invalidateEnabledCache } from '../registry';
import { createSettingsIcon } from './icons';
import { refreshModalUI, createSwitch, updateAllTexts } from './settings/utils';
import {
    createSectionIcon,
    createFontSelector,
    createChatsSection,
    createAboutSection,
    createLanguageSection,
} from './settings/other';
import type { SectionMeta } from './settings/types';

const ANIM_DURATION = 200;
const SECTION_ORDER = ['general', 'security', 'appearance', 'media', 'other'];

const SECTION_MAP: Record<string, SectionMeta> = {
    general: { icon: 'general', key: 'sectionGeneral' },
    security: { icon: 'security', key: 'sectionSecurity' },
    appearance: { icon: 'appearance', key: 'sectionAppearance' },
    media: { icon: 'media', key: 'sectionMedia' },
    other: { icon: 'other', key: 'sectionOther' },
    language: { icon: 'language', key: 'sectionLanguage' },
    about: { icon: 'about', key: 'sectionAbout' },
};

const FEATURE_SECTION_MAP: Record<string, string> = {
    hideStories: 'general',
    hideSferum: 'general',
    blockAnalytics: 'security',
    hidePhone: 'security',
    showCrown: 'appearance',
    replaceTitle: 'appearance',
    showMetadata: 'media',
    replaceMax: 'other',
    logView: 'other',
    messageDots: 'appearance',
    betterVoice: 'media',
};
const CSS = `
@keyframes kmodFadeScale{from{opacity:0;transform:scale(.97) translateY(6px)}to{opacity:1;transform:scale(1) translateY(0)}}
.kmod-settings-overlay{position:fixed;inset:0;background:rgba(10,10,15,0.85);display:flex;justify-content:center;align-items:center;z-index:999999;animation:kmodFadeScale ${ANIM_DURATION}ms ease;backdrop-filter:blur(4px)}
.kmod-settings-window{background:#0a0a0f;border-radius:24px;box-shadow:0 40px 120px rgba(0,0,0,0.8);width:92%;max-width:800px;height:88vh;max-height:720px;display:flex;flex-direction:column;overflow:hidden;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f0f0f0;border:1px solid rgba(255,255,255,0.04)}
.kmod-settings-header{display:flex;justify-content:space-between;align-items:center;padding:24px 28px;background:#0f0f1a;border-bottom:1px solid rgba(255,255,255,0.04);flex-shrink:0}
.kmod-settings-header h2{font-size:28px;font-weight:900;color:#fff;margin:0;display:flex;align-items:center;gap:12px;letter-spacing:-1px}
.kmod-settings-header h2 .gear{color:rgba(255,255,255,0.3);display:flex;align-items:center}
.kmod-settings-header h2 .gear svg{width:24px;height:24px}
.kmod-settings-close{background:transparent;border:1px solid rgba(255,255,255,0.06);color:rgba(255,255,255,0.3);font-size:20px;cursor:pointer;width:40px;height:40px;border-radius:60px;transition:all .2s;display:flex;align-items:center;justify-content:center}
.kmod-settings-close:hover{color:#fff;border-color:rgba(255,255,255,0.15);transform:scale(1.04)}
.kmod-settings-body{display:flex;flex:1;overflow:hidden;background:#0a0a0f}
.kmod-settings-sidebar{width:200px;min-width:160px;background:#0f0f1a;padding:16px 10px;overflow-y:auto;flex-shrink:0;border-right:1px solid rgba(255,255,255,0.03)}
.kmod-settings-sidebar::-webkit-scrollbar{width:3px}
.kmod-settings-sidebar::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.06);border-radius:10px}
.kmod-sidebar-item{display:flex;align-items:center;gap:14px;padding:10px 16px;border-radius:12px;cursor:pointer;color:rgba(255,255,255,0.3);font-size:15px;font-weight:700;transition:all .2s;letter-spacing:-0.2px}
.kmod-sidebar-item:hover{color:rgba(255,255,255,0.7);background:rgba(255,255,255,0.03)}
.kmod-sidebar-item.active{color:#fff;background:rgba(255,255,255,0.06)}
.kmod-sidebar-item .icon{width:20px;height:20px;flex-shrink:0;display:flex;align-items:center;justify-content:center}
.kmod-settings-content{flex:1;padding:24px 28px 20px;overflow-y:auto;background:#0a0a0f}
.kmod-settings-content::-webkit-scrollbar{width:3px}
.kmod-settings-content::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.06);border-radius:10px}
.kmod-settings-section{display:none}
.kmod-settings-section.active{display:block}
.kmod-settings-section .section-header{margin-bottom:24px}
.kmod-settings-section .section-header h3{font-size:22px;font-weight:900;color:#fff;margin:0 0 4px;letter-spacing:-0.5px}
.kmod-settings-section .section-header .subtitle{font-size:14px;color:rgba(255,255,255,0.2);margin:0;font-weight:600;letter-spacing:0.3px;text-transform:uppercase}
.kmod-feature-item{display:flex;align-items:center;justify-content:space-between;padding:14px 0;border-bottom:1px solid rgba(255,255,255,0.03);gap:16px}
.kmod-feature-item:last-child{border-bottom:none}
.kmod-feature-item .info{flex:1;min-width:0}
.kmod-feature-item .info .label{font-size:16px;font-weight:700;color:#f0f0f0;letter-spacing:-0.2px}
.kmod-feature-item .info .desc{font-size:13px;color:rgba(255,255,255,0.25);margin-top:2px;line-height:1.4;font-weight:500}
.kmod-feature-item .status-badge{font-size:11px;font-weight:700;color:rgba(255,255,255,0.2);flex-shrink:0;min-width:40px;text-align:right;letter-spacing:0.5px;text-transform:uppercase}
.kmod-feature-item .status-badge.on{color:#4ade80}
.kmod-feature-item .status-badge.off{color:#ed4245}
.kmod-switch{position:relative;width:44px;height:26px;background:rgba(255,255,255,0.06);border-radius:40px;cursor:pointer;transition:background .25s;flex-shrink:0;border:none;padding:0;outline:0}
.kmod-switch.active{background:#4ade80}
.kmod-switch::after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;background:#fff;border-radius:50%;transition:transform .25s cubic-bezier(0.34,1.56,0.64,1);box-shadow:0 2px 8px rgba(0,0,0,0.3)}
.kmod-switch.active::after{transform:translateX(18px)}
.kmod-switch:hover{filter:brightness(1.1)}
.kmod-language-row{display:flex;align-items:center;justify-content:space-between;padding:14px 0;border-bottom:1px solid rgba(255,255,255,0.03);gap:16px}
.kmod-language-row label{font-size:16px;font-weight:700;color:#f0f0f0;letter-spacing:-0.2px}
.kmod-language-row select{background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:8px 16px;font-size:15px;font-weight:700;color:#f0f0f0;cursor:pointer;outline:0;min-width:140px;transition:border-color .2s}
.kmod-language-row select:focus{border-color:rgba(255,255,255,0.15)}
.kmod-about-content{padding:4px 0}
.kmod-about-content .name{font-size:28px;font-weight:900;color:#fff;letter-spacing:-1px}
.kmod-about-content .version{font-size:15px;color:rgba(255,255,255,0.2);margin-top:2px;font-weight:600;text-transform:uppercase;letter-spacing:1px}
.kmod-about-content .author{font-size:15px;color:rgba(255,255,255,0.15);margin-top:2px;font-weight:600}
.kmod-about-content .desc{font-size:15px;color:rgba(255,255,255,0.2);margin-top:12px;line-height:1.6;font-weight:500}
.kmod-about-divider{height:1px;background:rgba(255,255,255,0.04);margin:12px 0}
.kmod-settings-footer{display:flex;justify-content:space-between;align-items:center;padding:16px 28px;background:#0f0f1a;border-top:1px solid rgba(255,255,255,0.04);flex-shrink:0}
.kmod-settings-footer .status{font-size:12px;color:#4ade80;font-weight:700;display:flex;align-items:center;gap:8px;letter-spacing:0.5px;text-transform:uppercase}
.kmod-settings-footer .status .dot{width:8px;height:8px;border-radius:50%;background:#4ade80;display:inline-block;box-shadow:0 0 20px rgba(74,222,128,0.3)}
.kmod-settings-footer .actions{display:flex;gap:10px}
.kmod-settings-footer .actions button{padding:8px 20px;border-radius:60px;font-size:13px;font-weight:700;cursor:pointer;transition:all .2s;border:none;background:transparent;color:rgba(255,255,255,0.3);letter-spacing:0.3px}
.kmod-settings-footer .actions .btn-reset:hover{color:#ed4245;background:rgba(237,66,69,0.08)}
.kmod-settings-footer .actions .btn-close{background:rgba(255,255,255,0.06);color:rgba(255,255,255,0.5);border:1px solid rgba(255,255,255,0.04)}
.kmod-settings-footer .actions .btn-close:hover{background:rgba(255,255,255,0.1);color:#fff;transform:scale(1.02)}
.kmod-font-select-wrapper{display:flex;align-items:center;margin-left:12px}
.kmod-font-select{background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:6px 14px;color:#f0f0f0;font-size:14px;font-weight:600;cursor:pointer;outline:0;transition:border-color .2s;min-width:140px}
.kmod-font-select:focus{border-color:rgba(255,255,255,0.15)}
.kmod-font-select option{background:#0a0a0f;color:#f0f0f0}
.kmod-chats-section-btn{background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);color:#f0f0f0;padding:14px 24px;border-radius:12px;cursor:pointer;font-size:15px;font-weight:700;transition:all 0.2s;width:100%;letter-spacing:-0.2px}
.kmod-chats-section-btn:hover{background:rgba(255,255,255,0.1);transform:scale(1.01)}
.kmod-tags-preview{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px;padding:12px 16px;background:rgba(255,255,255,0.02);border-radius:12px;border:1px solid rgba(255,255,255,0.03);min-height:40px;align-items:center}
.kmod-tag-preview-item{display:inline-block;color:#fff;font-size:11px;font-weight:700;padding:2px 12px;border-radius:12px;margin:2px 0}
.kmod-template-item{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:rgba(255,255,255,0.02);border-radius:8px;margin-bottom:4px;border:1px solid rgba(255,255,255,0.03)}
.kmod-template-command{color:#4ade80;font-weight:700;font-size:13px;font-family:monospace}
.kmod-template-text{color:rgba(255,255,255,0.5);font-size:13px;flex:1;margin-left:12px}
.kmod-template-delete{background:transparent;border:none;color:rgba(255,255,255,0.2);cursor:pointer;font-size:14px;transition:all 0.2s;padding:4px 8px;border-radius:6px}
.kmod-template-delete:hover{color:#ed4245;background:rgba(237,66,69,0.1)}
.kmod-template-form{display:none;gap:8px;flex-wrap:wrap;margin-bottom:8px;padding:12px;background:rgba(255,255,255,0.02);border-radius:10px;border:1px solid rgba(255,255,255,0.04)}
@media (max-width:640px){.kmod-settings-window{height:95vh;max-height:none;border-radius:16px;width:98%}.kmod-settings-sidebar{width:52px;min-width:52px;padding:10px 6px}.kmod-sidebar-item .label{display:none}.kmod-sidebar-item{justify-content:center;padding:10px;border-radius:10px}.kmod-settings-content{padding:16px 18px}.kmod-feature-item{flex-wrap:wrap;gap:4px}.kmod-feature-item .status-badge{text-align:left;min-width:auto}.kmod-settings-header h2{font-size:20px}.kmod-language-row{flex-direction:column;align-items:flex-start;gap:8px}.kmod-language-row select{width:100%}.kmod-settings-footer{flex-wrap:wrap;gap:8px;padding:14px 18px}.kmod-font-select-wrapper{width:100%;margin-left:0;margin-top:6px}.kmod-font-select{width:100%}}
`;

function ensureStyles(): void {
    if (document.querySelector('#kmod-settings-styles')) return;
    const s = document.createElement('style');
    s.id = 'kmod-settings-styles';
    s.textContent = CSS;
    document.head.appendChild(s);
}

function createFeatureItem(key: string, feature: any): HTMLElement {
    const enabled = isFeatureEnabled(key);
    const label = getLocale(feature.label as any);
    const descKey = feature.label.replace(/Label$/, '') + 'Desc';
    const desc = getLocale(descKey as any);

    const item = document.createElement('div');
    item.className = 'kmod-feature-item';

    const info = document.createElement('div');
    info.className = 'info';
    const labelEl = document.createElement('div');
    labelEl.className = 'label';
    labelEl.textContent = label;
    info.appendChild(labelEl);
    if (desc && desc !== descKey) {
        const descEl = document.createElement('div');
        descEl.className = 'desc';
        descEl.textContent = desc;
        info.appendChild(descEl);
    }
    item.appendChild(info);

    const badge = document.createElement('span');
    badge.className = `status-badge ${enabled ? 'on' : 'off'}`;
    badge.textContent = enabled ? getLocale('statusEnabled') : getLocale('statusDisabled');
    item.appendChild(badge);

    const wrap = document.createElement('div');
    const sw = createSwitch(enabled, () => {
        const next = toggleFeature(key);
        badge.textContent = next ? getLocale('statusEnabled') : getLocale('statusDisabled');
        badge.className = `status-badge ${next ? 'on' : 'off'}`;
        const btn = wrap.querySelector('.kmod-switch');
        if (btn) {
            btn.className = `kmod-switch${next ? ' active' : ''}`;
            btn.setAttribute('aria-checked', String(next));
        }
    });
    wrap.appendChild(sw);
    item.appendChild(wrap);
    return item;
}

function createSection(key: string): HTMLElement {
    if (key === 'chats') return createChatsSection();

    const section = document.createElement('div');
    section.className = `kmod-settings-section${key === 'general' ? ' active' : ''}`;
    section.dataset.section = key;

    const header = document.createElement('div');
    header.className = 'section-header';
    const title = document.createElement('h3');
    title.setAttribute('data-i18n', SECTION_MAP[key]?.key || '');
    title.textContent = getLocale(SECTION_MAP[key]?.key as any || '');
    header.appendChild(title);

    const descKey = (SECTION_MAP[key]?.key || '') + 'Desc';
    const descText = getLocale(descKey as any);
    if (descText && descText !== String(descKey)) {
        const sub = document.createElement('p');
        sub.className = 'subtitle';
        sub.setAttribute('data-i18n', descKey);
        sub.textContent = descText;
        header.appendChild(sub);
    }
    section.appendChild(header);

    const list = document.createElement('div');
    list.className = 'kmod-features-list';
    const features = Object.entries(FEATURES).filter(([k]) => FEATURE_SECTION_MAP[k] === key);
    for (const [k, f] of features) list.appendChild(createFeatureItem(k, f));
    section.appendChild(list);

    if (key === 'appearance') section.appendChild(createFontSelector());
    return section;
}

let overlayEl: HTMLDivElement | null = null;
let unwatchLocale: (() => void) | null = null;
let currentWindow: HTMLElement | null = null;

function closeModal(): void {
    if (overlayEl) { overlayEl.remove(); overlayEl = null; currentWindow = null; }
    if (unwatchLocale) { unwatchLocale(); unwatchLocale = null; }
}

function buildModal(): void {
    ensureStyles();

    const overlay = document.createElement('div');
    overlay.className = 'kmod-settings-overlay';

    const windowEl = document.createElement('div');
    windowEl.className = 'kmod-settings-window';
    currentWindow = windowEl;

    // Header
    const header = document.createElement('div');
    header.className = 'kmod-settings-header';
    const title = document.createElement('h2');
    const gear = document.createElement('span');
    gear.className = 'gear';
    const icon = createSettingsIcon();
    icon.style.width = '24px';
    icon.style.height = '24px';
    gear.appendChild(icon);
    title.appendChild(gear);
    const titleText = document.createElement('span');
    titleText.setAttribute('data-i18n', 'settingsTitle');
    titleText.textContent = getLocale('settingsTitle');
    title.appendChild(titleText);
    const closeBtn = document.createElement('button');
    closeBtn.className = 'kmod-settings-close';
    closeBtn.innerHTML = '✕';
    closeBtn.addEventListener('click', closeModal);
    header.appendChild(title);
    header.appendChild(closeBtn);

    // Body
    const body = document.createElement('div');
    body.className = 'kmod-settings-body';

    const sidebar = document.createElement('nav');
    sidebar.className = 'kmod-settings-sidebar';
    const sectionKeys = [...SECTION_ORDER, 'language', 'about'];

    for (const key of sectionKeys) {
        const item = document.createElement('div');
        item.className = `kmod-sidebar-item${key === 'general' ? ' active' : ''}`;
        item.dataset.section = key;

        const iconSpan = document.createElement('span');
        iconSpan.className = 'icon';
        iconSpan.innerHTML = createSectionIcon(SECTION_MAP[key]?.icon || 'other');
        item.appendChild(iconSpan);

        const label = document.createElement('span');
        label.className = 'label';
        label.setAttribute('data-i18n', SECTION_MAP[key]?.key || '');
        label.textContent = getLocale(SECTION_MAP[key]?.key as any || '');
        item.appendChild(label);

        item.addEventListener('click', () => {
            sidebar.querySelectorAll('.kmod-sidebar-item').forEach(el => el.classList.remove('active'));
            item.classList.add('active');
            const content = body.querySelector('.kmod-settings-content')!;
            content.querySelectorAll('.kmod-settings-section').forEach(el => el.classList.remove('active'));
            const target = content.querySelector(`.kmod-settings-section[data-section="${key}"]`) as HTMLElement;
            if (target) target.classList.add('active');
        });
        sidebar.appendChild(item);
    }

    const content = document.createElement('div');
    content.className = 'kmod-settings-content';
    for (const key of SECTION_ORDER) content.appendChild(createSection(key));
    content.appendChild(createLanguageSection());
    content.appendChild(createAboutSection());

    body.appendChild(sidebar);
    body.appendChild(content);

    // Footer
    const footer = document.createElement('div');
    footer.className = 'kmod-settings-footer';

    const status = document.createElement('div');
    status.className = 'status';
    const dot = document.createElement('span');
    dot.className = 'dot';
    status.appendChild(dot);
    const statusText = document.createElement('span');
    statusText.setAttribute('data-i18n', 'statusActive');
    statusText.textContent = getLocale('statusActive');
    status.appendChild(statusText);
    footer.appendChild(status);

    const actions = document.createElement('div');
    actions.className = 'actions';

    const resetBtn = document.createElement('button');
    resetBtn.className = 'btn-reset';
    resetBtn.setAttribute('data-i18n', 'resetButton');
    resetBtn.textContent = getLocale('resetButton');
    resetBtn.addEventListener('click', () => {
        if (confirm(getLocale('resetConfirm'))) {
            storage.resetToDefaults();
            invalidateEnabledCache();
            location.reload();
        }
    });

    const closeFooter = document.createElement('button');
    closeFooter.className = 'btn-close';
    closeFooter.setAttribute('data-i18n', 'closeButton');
    closeFooter.textContent = getLocale('closeButton');
    closeFooter.addEventListener('click', closeModal);

    actions.appendChild(resetBtn);
    actions.appendChild(closeFooter);
    footer.appendChild(actions);

    windowEl.appendChild(header);
    windowEl.appendChild(body);
    windowEl.appendChild(footer);
    overlay.appendChild(windowEl);

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeModal();
    });

    const escHandler = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
            closeModal();
            document.removeEventListener('keydown', escHandler);
        }
    };
    document.addEventListener('keydown', escHandler);

    unwatchLocale = onLocaleChange(() => {
        if (!currentWindow) return;
        refreshModalUI(currentWindow);
    });

    document.body.appendChild(overlay);
    overlayEl = overlay;
}

export function openSettingsModal(): void {
    if (overlayEl) {
        closeModal();
        setTimeout(buildModal, 60);
    } else {
        buildModal();
    }
}

export function closeSettingsModal(): void {
    closeModal();
}

export function toggleSettingsModal(): void {
    if (overlayEl) closeModal();
    else openSettingsModal();
}