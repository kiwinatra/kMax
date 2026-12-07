/*
* @author: potemk.in
* @brief: Central feature registry — state, enabling, disabling, batch-driven DOM application.
*/

import { storage } from './core/storage';
import { logger } from './core/logger';
import { ObserverBatch } from './core/observer';
import type { StorageKey } from './types';

import { enable as enableAnalytics, disable as disableAnalytics } from './features/blockAnalytics';
import { enable as enableCrown, disable as disableCrown, apply as applyCrown } from './features/addCrown';
import { enable as enableMetadata, disable as disableMetadata, apply as applyMetadata } from './features/showMetadata';
import { enable as enableHideStories, disable as disableHideStories, apply as applyHideStories } from './features/hideStories';
import { enable as enableHideSferum, disable as disableHideSferum, apply as applyHideSferum } from './features/hideSferum';
import { enable as enableHidePhone, disable as disableHidePhone, apply as applyHidePhone } from './features/hidePhone';
import { enable as enableReplaceMax, disable as disableReplaceMax, apply as applyReplaceMax } from './features/replaceMax';
import { enable as enableReplaceTitle, disable as disableReplaceTitle, apply as applyReplaceTitle } from './features/replaceTitle';
import { enable as enableLogView, disable as disableLogView, apply as applyLogView } from './features/logView';
import { enable as enableChatTags, disable as disableChatTags, apply as applyChatTags } from './features/chatTags';
import { enable as enableTemplates, disable as disableTemplates, apply as applyTemplates } from './features/templates';
import { enable as enableMessageDots, disable as disableMessageDots, apply as applyMessageDots } from './features/messageDots';
import { enable as enableBetterVoice, disable as disableBetterVoice, apply as applyBetterVoice } from './features/betterVoice';

export type FeatureSection = 'general' | 'security' | 'appearance' | 'media' | 'other' | 'chats';

export interface Feature {
    key: string; default: boolean; label: string; section: FeatureSection;
    apply: (batch?: ObserverBatch) => void;
    enable: () => void;
    disable: () => void;
    lazy?: boolean;
    selectors?: string[];
}

export const FEATURES: Record<string, Feature> = {
    hideStories: { key: 'hideStories', default: false, label: 'hideStoriesLabel', section: 'general', apply: applyHideStories, enable: enableHideStories, disable: disableHideStories, lazy: true, selectors: ['.storiesStack'] },
    logView: { key: 'logView', default: false, label: 'logViewLabel', section: 'other', apply: applyLogView, enable: enableLogView, disable: disableLogView, lazy: true },
    hideSferum: { key: 'hideSferum', default: false, label: 'hideSferumLabel', section: 'general', apply: applyHideSferum, enable: enableHideSferum, disable: disableHideSferum, lazy: true, selectors: ['.item.svelte-6bkz6t', '.item'] },
    blockAnalytics: { key: 'blockAnalytics', default: false, label: 'blockAnalyticsLabel', section: 'security', apply: enableAnalytics, enable: enableAnalytics, disable: disableAnalytics, lazy: false },
    hidePhone: { key: 'hidePhone', default: false, label: 'hidePhoneLabel', section: 'security', apply: applyHidePhone, enable: enableHidePhone, disable: disableHidePhone, lazy: true, selectors: ['.phone'] },
    showCrown: { key: 'showCrown', default: false, label: 'showCrownLabel', section: 'appearance', apply: applyCrown, enable: enableCrown, disable: disableCrown, lazy: true },
    replaceTitle: { key: 'replaceTitle', default: false, label: 'replaceTitleLabel', section: 'appearance', apply: applyReplaceTitle, enable: enableReplaceTitle, disable: disableReplaceTitle, lazy: false },
    showMetadata: { key: 'showMetadata', default: false, label: 'showMetadataLabel', section: 'media', apply: applyMetadata, enable: enableMetadata, disable: disableMetadata, lazy: true, selectors: ['div.actions.svelte-2k9gk6', 'img'] },
    replaceMax: { key: 'replaceMax', default: false, label: 'replaceMaxLabel', section: 'other', apply: applyReplaceMax, enable: enableReplaceMax, disable: disableReplaceMax, lazy: true },
    chatTags: { key: 'chatTags', default: false, label: 'chatTagsLabel', section: 'chats', apply: applyChatTags, enable: enableChatTags, disable: disableChatTags, lazy: true, selectors: ['.wrapper.svelte-q2jdqb', '.cell.svelte-q2jdqb'] },
    templates: { key: 'templates', default: false, label: 'templatesLabel', section: 'chats', apply: applyTemplates, enable: enableTemplates, disable: disableTemplates, lazy: true, selectors: ['.contenteditable.svelte-1k31az8', '[contenteditable="true"]'] },
    messageDots: { key: 'messageDots', default: false, label: 'messageDotsLabel', section: 'appearance', apply: applyMessageDots, enable: enableMessageDots, disable: disableMessageDots, lazy: true, selectors: ['.message.svelte-1htnb3l', '.message'] },
    betterVoice: { key: 'betterVoice', default: false, label: 'betterVoiceLabel', section: 'media', apply: applyBetterVoice, enable: enableBetterVoice, disable: disableBetterVoice, lazy: true, selectors: ['.attachAudio.svelte-15vy73c', '.attachAudio'] },
};

const KEY_LIST = Object.keys(FEATURES);
const DUAL_KEYED = new Set(['chatTags', 'templates']);
const enabled = new Set<string>();
let initDone = false;

const isDual = (k: string) => DUAL_KEYED.has(k);
const hasOwn = Object.prototype.hasOwnProperty;

function isOn(key: string): boolean {
    if (isDual(key)) {
        const d = storage.get<{ enabled?: boolean }>(key as StorageKey);
        return !!(d && d.enabled);
    }
    return storage.getBoolean(key as any);
}

function sync(): void {
    enabled.clear();
    for (const k of KEY_LIST) if (isOn(k)) enabled.add(k);
    initDone = true;
}

function ensure(): void {
    if (!initDone) sync();
}

export function getFeatureKeys(): string[] { return KEY_LIST; }

export function getFeature(key: string): Feature | undefined {
    if (!hasOwn.call(FEATURES, key)) return undefined;
    return FEATURES[key];
}

export function getFeaturesBySection(section: string): [string, Feature][] {
    return Object.entries(FEATURES).filter(([, f]) => f.section === section);
}

export function applyAllFeatures(): void {
    sync();
    for (const k of KEY_LIST) {
        const f = FEATURES[k];
        try {
            if (enabled.has(k)) f.enable();
            else f.disable();
        } catch (e) {
            logger.error(`Failed to toggle feature: ${k}`, e);
            if (enabled.has(k)) enabled.delete(k);
        }
    }
}

export function applyFeature(key: string): void {
    if (!hasOwn.call(FEATURES, key)) return;
    const f = FEATURES[key];
    ensure();
    const should = isOn(key);
    if (should && !enabled.has(key)) {
        try { f.enable(); enabled.add(key); } catch (e) { logger.error(`Failed to enable: ${key}`, e); }
    } else if (!should && enabled.has(key)) {
        try { f.disable(); enabled.delete(key); } catch (e) { logger.error(`Failed to disable: ${key}`, e); }
    } else if (should) {
        try { f.apply(); } catch (e) { logger.error(`Failed to apply: ${key}`, e); }
    }
}

export function applyOnMutations(batch: ObserverBatch): void {
    ensure();
    if (enabled.size === 0) return;
    for (const k of enabled) {
        const f = FEATURES[k];
        if (!f) continue;
        if (f.selectors && f.selectors.length > 0 && !matchesAny(batch.addedNodes, f.selectors)) continue;
        try { f.apply(batch); } catch (e) { logger.error(`Failed to apply "${k}" on mutation:`, e); }
    }
}

function matchesAny(nodes: Node[], sels: string[]): boolean {
    if (nodes.length === 0) return false;
    for (const n of nodes) {
        if (!(n instanceof Element)) {
            const p = n.parentElement;
            if (p) for (const s of sels) { try { if (p.matches(s)) return true; } catch {} }
            continue;
        }
        for (const s of sels) { try { if (n.matches(s) || n.querySelector(s)) return true; } catch {} }
    }
    return false;
}

export function toggleFeature(key: string): boolean {
    if (!hasOwn.call(FEATURES, key)) { logger.warn(`Feature not found: ${key}`); return false; }
    const f = FEATURES[key];
    ensure();
    const next = !enabled.has(key);
    const dual = isDual(key);
    if (!dual) storage.setBoolean(key as any, next);
    try {
        if (next) { f.enable(); enabled.add(key); }
        else { f.disable(); enabled.delete(key); }
    } catch (e) {
        logger.error(`Failed to toggle: ${key}`, e);
        if (next && !dual) {
            storage.setBoolean(key as any, false);
            return false;
        }
    }
    return next;
}

export function isFeatureEnabled(key: string): boolean {
    ensure();
    return enabled.has(key);
}

export function invalidateEnabledCache(): void {
    initDone = false;
    enabled.clear();
}

if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', () => {
        enabled.clear();
        initDone = false;
    });
}