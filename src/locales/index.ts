/*
* @author: potemk.in
* @brief: Locale system — current language, translations, subscriptions.
* @desc: Type-safe access to ru/en dictionaries. Detects max.ru locale from __oneme_locale.
*/

import { ru } from './ru';
import { en } from './en';
import { storage } from '../core/storage';
import { logger } from '../core/logger';
import type { Locale, LocaleKey } from '../types';

export const locales = { ru, en } as const;
export type LocaleCode = keyof typeof locales;

const MAX_LOCALE_KEY = '__oneme_locale';

let current: LocaleCode = 'ru';
const listeners = new Set<() => void>();

function notify(): void {
    for (const cb of listeners) {
        try { cb(); } catch (e) { logger.error('Locale listener error:', e); }
    }
}

export function setLocale(locale: LocaleCode): void {
    if (!locales[locale]) {
        logger.warn(`Locale "${locale}" not found, falling back to "ru"`);
        locale = 'ru';
    }
    if (current === locale) return;
    current = locale;
    try { storage.set<'ru' | 'en'>('language', locale); } catch (e) {
        logger.error('Failed to save language:', e);
    }
    notify();
}

export function getLocale(key: LocaleKey): string {
    const v = locales[current][key];
    if (v === undefined || v === null) {
        logger.warn(`Translation key "${key}" not found in "${current}"`);
        return key;
    }
    return v;
}

export function getCurrentLocale(): LocaleCode { return current; }

/** 
 * Пытается вытащить локаль из max.ru (localStorage или document.cookie).
 * Возвращает 'ru' | 'en' | null.
 */
function getMaxLocale(): LocaleCode | null {
    // CHECK LOCALSTORAGE!
    try {
        const stored = localStorage.getItem(MAX_LOCALE_KEY);
        if (stored) {
            const norm = stored.toLowerCase().slice(0, 2);
            if (norm === 'ru' || norm === 'en') return norm;
        }
    } catch {}

    // if no localstorage, we check cookies
    try {
        const match = document.cookie.match(new RegExp('(^| )' + MAX_LOCALE_KEY + '=([^;]+)'));
        if (match) {
            const norm = match[2].toLowerCase().slice(0, 2);
            if (norm === 'ru' || norm === 'en') return norm;
        }
    } catch {}

    return null;
}

export function detectLocale(): LocaleCode {
    // kmax storage item
    try {
        const saved = storage.get<'ru' | 'en'>('language');
        if (saved === 'ru' || saved === 'en') return saved;
    } catch (e) { logger.debug('Failed to read our language:', e); }

    // locale of max.ru
    const maxLoc = getMaxLocale();
    if (maxLoc) {
        logger.debug(`Detected max.ru locale: ${maxLoc}`);
        return maxLoc;
    }

    // third: browser locale
    try {
        const lang = navigator.language || navigator.languages?.[0] || 'ru';
        return lang.startsWith('ru') ? 'ru' : 'en';
    } catch (e) {
        logger.debug('Failed to detect browser language:', e);
        return 'ru';
    }
}

export function initLocale(): void {
    const detected = detectLocale();
    current = detected;
    try { storage.set<'ru' | 'en'>('language', detected); } catch {}
    logger.info(`locale initialized: ${detected}`);
}

export function onLocaleChange(cb: () => void): () => void {
    listeners.add(cb);
    return () => { listeners.delete(cb); };
}

export type { LocaleCode as Locale };
