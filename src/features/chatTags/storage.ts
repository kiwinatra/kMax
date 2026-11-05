/*
* @author: potemk.in
* @brief: Persistence for chat tags.
*/

import { storage } from '../../core/storage';
import { ChatTag, ChatTagSettings } from './types';

const KEY = 'chatTags';

const def = (): ChatTagSettings => ({ tags: [], enabled: false });

export function getChatTags(): ChatTagSettings {
    try {
        const d = storage.get<ChatTagSettings>(KEY);
        if (d && Array.isArray(d.tags)) {
            return { tags: d.tags, enabled: typeof d.enabled === 'boolean' ? d.enabled : false };
        }
    } catch {}
    return def();
}

export function saveChatTags(s: ChatTagSettings): void {
    storage.set(KEY, s);
}

export function addTag(tag: ChatTag): void {
    const s = getChatTags();
    s.tags.push(tag);
    saveChatTags(s);
}

export function removeTag(id: string): void {
    const s = getChatTags();
    s.tags = s.tags.filter(t => t.id !== id);
    saveChatTags(s);
}

export function updateTag(id: string, updates: Partial<ChatTag>): void {
    const s = getChatTags();
    const i = s.tags.findIndex(t => t.id === id);
    if (i === -1) return;
    s.tags[i] = { ...s.tags[i], ...updates };
    saveChatTags(s);
}

export function getTagByChatName(name: string): ChatTag | undefined {
    if (!name) return undefined;
    const lower = name.toLowerCase();
    return getChatTags().tags.find(t => t.chatName.toLowerCase() === lower);
}

export function getTagsByChatName(name: string): ChatTag[] {
    if (!name) return [];
    const lower = name.toLowerCase();
    return getChatTags().tags.filter(t => t.chatName.toLowerCase().includes(lower));
}

export function getAllTags(): ChatTag[] {
    return getChatTags().tags;
}

export function clearAllTags(): void {
    saveChatTags(def());
}

export function generateTagId(): string {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}