/*
* @author: potemk.in
* @brief: Small version badge in the corner that opens the settings modal on click.
* @desc: Minimal — dim label, readable on hover, clickable → settings.
*/

import { CONFIG } from '../config';
import { openSettingsModal } from './settingsModal';
import { logger } from '../core/logger';

const BADGE = 'kmod-version-badge';
const STYLE_ID = 'kmod-version-badge-style';

function ensureStyles(): void {
    if (document.getElementById(STYLE_ID)) return;
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = `
.${BADGE}{position:fixed;right:10px;bottom:10px;z-index:99999;padding:2px 6px;border-radius:4px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10px;line-height:1.4;letter-spacing:.2px;color:rgba(255,255,255,.35);background:rgba(0,0,0,.35);cursor:pointer;user-select:none;transition:color .15s ease,background .15s ease}
.${BADGE}:hover{color:rgba(255,255,255,.75);background:rgba(0,0,0,.55)}
`;
    document.head.appendChild(s);
}

export function createVersionBadge(version: string = CONFIG.version): void {
    removeVersionBadge();
    ensureStyles();
    const b = document.createElement('div');
    b.className = BADGE;
    b.textContent = `v${version}`;
    b.title = 'kMax Mod';
    b.addEventListener('click', () => {
        logger.debug('Version badge clicked, opening settings');
        openSettingsModal();
    });
    document.body.appendChild(b);
}

export function removeVersionBadge(): void {
    document.querySelector(`.${BADGE}`)?.remove();
}