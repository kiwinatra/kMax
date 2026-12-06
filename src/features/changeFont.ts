import { storage } from '../core/storage';
import { logger } from '../core/logger';
import { FONTS, FontOption, FontCategory } from '../config';

const ALL_FONTS: readonly FontOption[] = [...FONTS.system, ...FONTS.google];
const FONT_BY_LABEL = new Map<string, FontOption>(ALL_FONTS.map(f => [f.label, f]));
const GOOGLE_LABELS = new Set<string>(FONTS.google.map(f => f.label));

const loadedGoogleFonts = new Set<string>();
let styleElement: HTMLStyleElement | null = null;

export function getFontByLabel(label: string): FontOption | undefined {
    return FONT_BY_LABEL.get(label);
}

export function getFontValue(label: string): string {
    return FONT_BY_LABEL.get(label)?.value ?? FONTS.system[0].value;
}

export function isGoogleFont(label: string): boolean {
    return GOOGLE_LABELS.has(label);
}

export function getFontCategory(label: string): FontCategory {
    return GOOGLE_LABELS.has(label) ? 'google' : 'system';
}

function loadGoogleFont(font: FontOption): Promise<void> {
    if (!('url' in font) || !font.url) return Promise.resolve();
    if (loadedGoogleFonts.has(font.label)) return Promise.resolve();

    const url = font.url;
    return new Promise<void>(resolve => {
        if (document.querySelector(`link[href="${url}"]`)) {
            loadedGoogleFonts.add(font.label);
            resolve();
            return;
        }
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = url;
        link.onload = () => { loadedGoogleFonts.add(font.label); resolve(); };
        link.onerror = () => { logger.warn(`font load failed: ${font.label}`); resolve(); };
        document.head.appendChild(link);
    });
}

export async function applyFont(fontFamily: string, fontLabel?: string): Promise<void> {
    if (styleElement) { styleElement.remove(); styleElement = null; }

    if (!fontFamily) { document.body.style.fontFamily = ''; return; }

    if (fontLabel) {
        const font = FONT_BY_LABEL.get(fontLabel);
        if (font && 'url' in font && font.url) await loadGoogleFont(font);
    }

    const el = document.createElement('style');
    el.id = 'kmod-font-style';
    el.textContent = `*{font-family:${fontFamily}!important}`;
    document.head.appendChild(el);
    styleElement = el;
}

export async function applyStoredFont(): Promise<void> {
    const label = storage.get<string>('fontFamily' as any);
    if (!label) return;
    const font = FONT_BY_LABEL.get(label);
    if (font) await applyFont(font.value, label);
}

export async function setFont(label: string): Promise<void> {
    const font = FONT_BY_LABEL.get(label);
    if (!font) { logger.warn(`font not found: ${label}`); return; }
    storage.set('fontFamily' as any, label);
    await applyFont(font.value, label);
}

export const fontOptions = ALL_FONTS;
export const systemFonts = FONTS.system;
export const googleFonts = FONTS.google;