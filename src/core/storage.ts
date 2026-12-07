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

export interface Settings {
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
        return cache.get(key) as T | null;
    }
    
    try {
        const raw = localStorage.getItem(PREFIX + key);
        if (raw === null) {
            cache.set(key, null);
            return null;
        }
        const parsed = JSON.parse(raw) as T;
        cache.set(key, parsed);
        return parsed;
    } catch {
        cache.set(key, null);
        return null;
    }
}

function setValue<T = unknown>(key: StorageKey, value: T): void {
    if (value === undefined) {
        removeValue(key);
        return;
    }
    
    try {
        localStorage.setItem(PREFIX + key, JSON.stringify(value));
        cache.set(key, value); // Обновляем кэш только после успешной записи
        if (debugMode) console.log('[STORAGE] Saved', PREFIX + key, value);
    } catch (e) {
        console.error(`[STORAGE] Set error for "${key}":`, e);
    }
}

function removeValue(key: StorageKey): void {
    cache.delete(key);
    try { 
        localStorage.removeItem(PREFIX + key); 
    } catch (e) {
        console.error(`[STORAGE] Remove error for "${key}":`, e);
    }
}

function getBooleanValue(key: StorageKey): boolean {
    if (cache.has(key)) return Boolean(cache.get(key));
    
    try {
        const raw = localStorage.getItem(PREFIX + key);
        if (raw === null) {
            const def = Boolean(DEFAULTS[key as keyof Settings]);
            cache.set(key, def);
            return def;
        }
        
        let val: boolean;
        try { 
            val = Boolean(JSON.parse(raw)); 
        } catch { 
            val = raw === 'true'; 
        }
        
        cache.set(key, val);
        return val;
    } catch {
        return Boolean(DEFAULTS[key as keyof Settings]);
    }
}

function getAllSettings(): Settings {
    const result = { ...DEFAULTS };
    
    for (const key of Object.keys(DEFAULTS) as (keyof Settings)[]) {
        if (key === 'language') {
            result.language = getValue<'ru' | 'en'>('language') || 'ru';
        } else {
            // Приводим ключ к StorageKey, так как все ключи из Settings есть в StorageKey
            (result as any)[key] = getBooleanValue(key as StorageKey);
        }
    }
    
    return result;
}

function getAllKeysList(): StorageKey[] {
    const keys: StorageKey[] = [];
    try {
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith(PREFIX)) {
                keys.push(k.slice(PREFIX.length) as StorageKey);
            }
        }
    } catch {}
    return keys;
}

function getAllStoredValues(): Record<string, unknown> {
    const result: Record<string, unknown> = Object.create(null); // Защита от prototype pollution
    for (const k of getAllKeysList()) {
        result[k] = getValue(k);
    }
    return result;
}

function resetToDefaults(): void {
    for (const [k, v] of Object.entries(DEFAULTS)) {
        setValue(k as StorageKey, v);
    }
}

function clearAllStorage(): void {
    const keys = getAllKeysList();
    for (const k of keys) {
        removeValue(k);
    }
}

function hasValue(key: StorageKey): boolean {
    if (cache.has(key)) return cache.get(key) !== null;
    try { 
        return localStorage.getItem(PREFIX + key) !== null; 
    } catch { 
        return false; 
    }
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