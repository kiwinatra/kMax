/*
* @author: potemk.in
* @brief: Locale system — current language, translations, subscriptions.
* @desc: Type-safe access to ru/en dictionaries. On switch, dict is loaded once,
*       subsequent getLocale() are O(1) lookups. Listeners notified on change.
*/

import { ru } from './ru';
import { en } from './en';
import { storage } from '../core/storage';
import { logger } from '../core/logger';
import type { Locale, LocaleKey } from '../types';

export const locales = { ru, en } as const;
export type LocaleCode = keyof typeof locales;

let current: LocaleCode = 'ru';
let dict: Locale = ru;
let listeners: Array<() => void> = [];

function notify(): void {
    for (const cb of listeners.slice()) {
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
    dict = locales[locale] as Locale;
    try { storage.set<'ru' | 'en'>('language', locale); } catch (e) {
        logger.error('Failed to save language:', e);
    }
    notify();
}

export function getLocale(key: LocaleKey): string {
    const v = dict[key];
    if (v === undefined || v === null) {
        logger.warn(`Translation key "${key}" not found in "${current}"`);
        return key;
    }
    return v;
}

export function getCurrentLocale(): LocaleCode { return current; }

export function detectLocale(): LocaleCode {
    try {
        const saved = storage.get<'ru' | 'en'>('language');
        if (saved === 'ru' || saved === 'en') return saved;
    } catch (e) { logger.debug('Failed to read language:', e); }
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
    dict = locales[detected] as Locale;
    try { storage.set<'ru' | 'en'>('language', detected); } catch {}
    logger.info(`🌐 Locale initialized: ${detected}`);
}

export function onLocaleChange(cb: () => void): () => void {
    listeners.push(cb);
    return () => { listeners = listeners.filter(x => x !== cb); };
}

export type { LocaleCode as Locale };