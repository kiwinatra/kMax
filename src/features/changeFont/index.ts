/*
* @author: potemk.in
* @brief: Site-wide font switcher using a single CSS custom property.
* @desc: Uses a :root variable + explicit rule for html/body and form controls.
*       Google Fonts loaded via a single <link> tag. No timers, no observers.
*/

import { logger } from '../../core/logger';
import { storage } from '../../core/storage';
import { FONTS } from '../../offsets';

export type FontCategory = 'system' | 'google';
export type FontOption = typeof FONTS.system[number] | typeof FONTS.google[number];

export const systemFonts = FONTS.system;
export const googleFonts = FONTS.google;
export const fontOptions: FontOption[] = [...FONTS.system, ...FONTS.google];

const STYLE_ID = 'kmod-font-style';
const LINK_ID = 'kmod-font-link';
const STORAGE_KEY = 'fontFamily';
const DEFAULT = FONTS.system[0].value;

let isEnabled = false;
let styleEl: HTMLStyleElement | null = null;
let linkEl: HTMLLinkElement | null = null;

export function getFontByLabel(label: string): FontOption | undefined {
    return fontOptions.find(f => f.label === label);
}

function ensureStyle(): HTMLStyleElement {
    if (styleEl && document.head.contains(styleEl)) return styleEl;
    document.getElementById(STYLE_ID)?.remove();
    styleEl = document.createElement('style');
    styleEl.id = STYLE_ID;
    document.head.appendChild(styleEl);
    return styleEl;
}

function removeStyle(): void {
    if (styleEl) { styleEl.remove(); styleEl = null; }
    document.getElementById(STYLE_ID)?.remove();
}

function ensureLink(url: string): void {
    if (linkEl && linkEl.href === url && document.head.contains(linkEl)) return;
    if (linkEl) { linkEl.remove(); linkEl = null; }
    document.getElementById(LINK_ID)?.remove();
    linkEl = document.createElement('link');
    linkEl.id = LINK_ID;
    linkEl.rel = 'stylesheet';
    linkEl.href = url;
    document.head.appendChild(linkEl);
}

function removeLink(): void {
    if (linkEl) { linkEl.remove(); linkEl = null; }
    document.getElementById(LINK_ID)?.remove();
}

function writeRule(fontValue: string): void {
    ensureStyle().textContent = `
:root { --kmod-font: ${fontValue}; }
html, body { font-family: var(--kmod-font) !important; }
button, input, textarea, select, option, optgroup { font-family: var(--kmod-font) !important; }
`;
}

export async function setFont(label: string): Promise<void> {
    const font = getFontByLabel(label);
    if (!font) { logger.warn(`🔤 Font not found: ${label}`); return; }
    storage.set(STORAGE_KEY, label);
    if ('url' in font && font.url) ensureLink(font.url);
    else removeLink();
    writeRule(font.value);
    logger.debug(`🔤 Font applied: ${label}`);
}

export function applyStoredFont(): void {
    const saved = storage.get<string>(STORAGE_KEY);
    if (!saved) return;
    const font = getFontByLabel(saved);
    if (!font) { logger.warn(`🔤 Saved font not found: ${saved}`); storage.remove(STORAGE_KEY); return; }
    if ('url' in font && font.url) ensureLink(font.url);
    else removeLink();
    writeRule(font.value);
    isEnabled = true;
}

export function apply(): void {
    if (storage.get<string>(STORAGE_KEY)) applyStoredFont();
}

export function enable(): void {
    if (isEnabled) return;
    isEnabled = true;
    applyStoredFont();
    logger.info('🔤 Font feature enabled');
}

export function disable(): void {
    if (!isEnabled) return;
    isEnabled = false;
    storage.remove(STORAGE_KEY);
    removeStyle();
    removeLink();
    logger.info('🔤 Font feature disabled (reset to system)');
}

export function toggle(): boolean {
    if (isEnabled) { disable(); return false; }
    enable();
    return true;
}

export function isFeatureEnabled(): boolean { return isEnabled; }

if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', () => { styleEl = null; linkEl = null; });
}