/*
* @author: potemk.in
* @brief: LocalStorage wrapper with in-memory cache.
* @desc: Typed access with cache layer to avoid repeated disk reads.
*/

export type StorageKey =
    | 'hideStories' | 'hideSferum' | 'replaceTitle' | 'hidePhone'
    | 'blockAnalytics' | 'showCrown' | 'showMetadata' | 'replaceMax'
    | 'language' | 'logView' | 'fontFamily' | 'chatTags' | 'templates' | 'selfSha' | 'messageDots'
    | 'betterVoice';

interface Settings {
    hideStories: boolean;
    hideSferum: boolean;
    replaceTitle: boolean;
    hidePhone: boolean;
    blockAnalytics: boolean;
    showCrown: boolean;
    showMetadata: boolean;
    replaceMax: boolean;
    language: 'ru' | 'en';
    logView: boolean;
    messageDots: boolean;
    betterVoice: boolean;
}

const DEFAULTS: Settings = {
    hideStories: false, hideSferum: false, replaceTitle: false, hidePhone: false,
    blockAnalytics: false, showCrown: false, showMetadata: false, replaceMax: false,
    language: 'ru', logView: false, messageDots: false, betterVoice: false,
};

const PREFIX = 'kmod_';
const cache = new Map<StorageKey, unknown>();
let debugMode = false;

function getValue<T = unknown>(key: StorageKey): T | null {
    if (cache.has(key)) {
        const v = cache.get(key);
        return (v === undefined ? null : v) as T | null;
    }
    let raw: string | null = null;
    try { raw = localStorage.getItem(PREFIX + key); } catch { return null; }
    if (raw === null) { cache.set(key, null); return null; }
    try {
        const parsed = JSON.parse(raw) as T;
        cache.set(key, parsed);
        return parsed;
    } catch {
        cache.set(key, null);
        return null;
    }
}

function setValue<T = unknown>(key: StorageKey, value: T): void {
    cache.set(key, value);
    try {
        localStorage.setItem(PREFIX + key, JSON.stringify(value));
        if (debugMode) console.log('[STORAGE] Saved', PREFIX + key, value);
    } catch (e) {
        console.error(`[STORAGE] Set error for "${key}":`, e);
    }
}

function removeValue(key: StorageKey): void {
    cache.delete(key);
    try { localStorage.removeItem(PREFIX + key); } catch (e) {
        console.error(`[STORAGE] Remove error for "${key}":`, e);
    }
}

function getBooleanValue(key: StorageKey): boolean {
    if (cache.has(key)) return Boolean(cache.get(key));
    let raw: string | null = null;
    try { raw = localStorage.getItem(PREFIX + key); } catch { return Boolean(DEFAULTS[key as keyof Settings]); }
    const value = raw === null
        ? Boolean(DEFAULTS[key as keyof Settings])
        : (() => { try { return Boolean(JSON.parse(raw)); } catch { return raw === 'true'; } })();
    cache.set(key, value);
    return value;
}

function getAllSettings(): Settings {
    return {
        hideStories: getBooleanValue('hideStories'),
        hideSferum: getBooleanValue('hideSferum'),
        replaceTitle: getBooleanValue('replaceTitle'),
        hidePhone: getBooleanValue('hidePhone'),
        blockAnalytics: getBooleanValue('blockAnalytics'),
        showCrown: getBooleanValue('showCrown'),
        showMetadata: getBooleanValue('showMetadata'),
        replaceMax: getBooleanValue('replaceMax'),
        language: getValue<'ru' | 'en'>('language') || 'ru',
        logView: getBooleanValue('logView'),
        messageDots: getBooleanValue('messageDots'),
        betterVoice: getBooleanValue('betterVoice'),
    };
}

function getAllKeysList(): string[] {
    const keys: string[] = [];
    try {
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith(PREFIX)) keys.push(k.slice(PREFIX.length));
        }
    } catch {}
    return keys;
}

function getAllStoredValues(): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const k of getAllKeysList()) result[k] = getValue(k as StorageKey);
    return result;
}

function resetToDefaults(): void {
    for (const [k, v] of Object.entries(DEFAULTS)) setValue(k as StorageKey, v);
}

function clearAllStorage(): void {
    for (const k of [
        'hideStories', 'hideSferum', 'replaceTitle', 'hidePhone',
        'blockAnalytics', 'showCrown', 'showMetadata', 'replaceMax',
        'language', 'logView', 'fontFamily', 'chatTags', 'templates',
        'betterVoice',
    ] as StorageKey[]) removeValue(k);
}

function hasValue(key: StorageKey): boolean {
    if (cache.has(key)) return cache.get(key) !== null;
    try { return localStorage.getItem(PREFIX + key) !== null; } catch { return false; }
}

export const storage = {
    setDebug(v: boolean): void { debugMode = v; },
    get: getValue,
    set: setValue,
    remove: removeValue,
    getBoolean: getBooleanValue,
    setBoolean: setValue,
    getAll: getAllSettings,
    resetToDefaults,
    clearAll: clearAllStorage,
    has: hasValue,
    getAllKeys: getAllKeysList,
    getAllValues: getAllStoredValues,
    invalidateCache(): void { cache.clear(); },
};

export { DEFAULTS as STORAGE_DEFAULTS };
export type { Settings as StorageSettings };