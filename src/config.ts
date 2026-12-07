/*
* @author: potemk.in
* @brief: App config, default settings, selectors, storage keys, validators.
* @desc: OFFSETS/FONTS/BETA_TESTERS генерируются из /src/data/*.csv на этапе сборки.
*       Version is injected from package.json at build time via __PKG_VERSION__.
*/

export {
    OFFSETS,
    FONTS,
    BETA_TESTERS,
} from 'virtual:kmod-data';
export type {
    SystemFont,
    GoogleFont,
    FontOption,
    FontCategory,
} from 'virtual:kmod-data';

import { OFFSETS } from 'virtual:kmod-data';

declare const __PKG_VERSION__: string;

export const CONFIG = {
    name: 'kMax Mod',
    version: __PKG_VERSION__,
    author: 'kiwinatra потемкин короче',
    site: 'max.ru',
} as const;

export const DEFAULT_SETTINGS = {
    hideStories: false, hideSferum: false, replaceTitle: false, hidePhone: false,
    blockAnalytics: false, showCrown: false, showMetadata: false, replaceMax: false,
    language: 'ru' as const, logView: false,
    fontFamily: 'system-ui, -apple-system, sans-serif',
    messageDots: false,
} as const;

export const SELECTORS = {
    name: OFFSETS.classes.name,
    phone: OFFSETS.classes.phone,
    phoneElement: OFFSETS.classes.phoneElement,
    sferumButton: OFFSETS.classes.sferumButton,
    settingsTab: OFFSETS.classes.settingsTab,
    stories: OFFSETS.classes.stories,
    photoContainer: OFFSETS.classes.photoContainer,
    mover: OFFSETS.classes.mover,
    headerTitle: OFFSETS.classes.headerTitle,
    attachAudio: OFFSETS.classes.attachAudio,
    voiceTranscription: OFFSETS.classes.voiceTranscription,
    voiceDuration: OFFSETS.classes.voiceDuration,
    voiceToggle: OFFSETS.classes.voiceToggle,
} as const;

export const TEXTS = {
    sferum: OFFSETS.texts.sferum,
    settings: OFFSETS.texts.settings,
    settingsRu: OFFSETS.texts.settingsRu,
} as const;

export const STORAGE_KEYS = {
    ...OFFSETS.storage.keys,
    logView: 'logView', fontFamily: 'fontFamily',
    chatTags: 'chatTags', templates: 'templates',
} as const;

export type Settings = typeof DEFAULT_SETTINGS;
export type SettingKey = keyof Settings;
export type Language = Settings['language'];
export type StorageKey = keyof typeof STORAGE_KEYS;

export const isValidSettingKey = (k: string): k is SettingKey => k in DEFAULT_SETTINGS;
export const getDefaultSetting = <K extends SettingKey>(k: K): Settings[K] => DEFAULT_SETTINGS[k];
export const isValidLanguage = (l: string): l is Language => l === 'ru' || l === 'en';
export const getAllSettingKeys = (): SettingKey[] => Object.keys(DEFAULT_SETTINGS) as SettingKey[];
export const getAllStorageKeys = (): StorageKey[] => Object.keys(STORAGE_KEYS) as StorageKey[];

export function validateSelectors(): boolean {
    for (const [k, v] of Object.entries(SELECTORS)) {
        if (!v) { console.warn(`[KMOD] Empty selector: ${k}`); return false; }
    }
    return true;
}

export function validateTexts(): boolean {
    for (const [k, v] of Object.entries(TEXTS)) {
        if (!v) { console.warn(`[KMOD] Empty text: ${k}`); return false; }
    }
    return true;
}

if (typeof window !== 'undefined' && (!validateSelectors() || !validateTexts())) {
    console.warn('[KMOD] Some selectors or texts are empty. Features may not work correctly.');
}

export default {
    CONFIG, DEFAULT_SETTINGS, SELECTORS, TEXTS, STORAGE_KEYS,
    validateSelectors, validateTexts, isValidSettingKey, getDefaultSetting,
    isValidLanguage, getAllSettingKeys, getAllStorageKeys,
};