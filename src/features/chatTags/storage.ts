/*
* @author: potemk.in
* @brief: Persistence for chat tags with cached validation.
* @desc: Tags are validated once on read, cached until the next save.
*       This avoids re-running regex on every getChatTags() call.
*/

import { storage } from '../../core/storage';
import { logger } from '../../core/logger';
import type { ChatTag, ChatTagsState } from './types';

const STORAGE_KEY = 'chatTags';
const DEFAULT_COLOR = '#888888';
const COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const MAX_TAG_NAME = 32;
const MAX_CHAT_NAME = 128;

const EMPTY: ChatTagsState = { enabled: false, tags: [] };

let cached: ChatTagsState | null = null;

function isValidColor(c: unknown): c is string {
    return typeof c === 'string' && COLOR_RE.test(c);
}

function isValidTag(t: unknown): t is ChatTag {
    if (!t || typeof t !== 'object') return false;
    const o = t as Record<string, unknown>;
    if (typeof o.id !== 'string' || !o.id) return false;
    if (typeof o.tagName !== 'string' || !o.tagName || o.tagName.length > MAX_TAG_NAME) return false;
    if (typeof o.chatName !== 'string' || !o.chatName || o.chatName.length > MAX_CHAT_NAME) return false;
    if (typeof o.createdAt !== 'number') return false;
    return true;
}

function sanitizeTag(t: ChatTag): ChatTag {
    return {
        id: t.id,
        tagName: t.tagName,
        chatName: t.chatName,
        color: isValidColor(t.color) ? t.color : DEFAULT_COLOR,
        createdAt: t.createdAt,
    };
}

function loadState(): ChatTagsState {
    const raw = storage.get<unknown>(STORAGE_KEY);
    if (!raw || typeof raw !== 'object') return { ...EMPTY };

    const data = raw as Record<string, unknown>;
    const enabled = Boolean(data.enabled);
    const tags = Array.isArray(data.tags)
        ? data.tags.filter(isValidTag).map(sanitizeTag)
        : [];

    return { enabled, tags };
}

export function getChatTags(): ChatTagsState {
    if (!cached) cached = loadState();
    return cached;
}

export function saveChatTags(state: ChatTagsState): void {
    const safe: ChatTagsState = {
        enabled: Boolean(state.enabled),
        tags: (state.tags || []).filter(isValidTag).map(sanitizeTag),
    };
    cached = safe;
    storage.set(STORAGE_KEY, safe);
}

export function addTag(tag: Omit<ChatTag, 'id'>): ChatTag | null {
    const temp: ChatTag = { ...tag, id: 'temp' };
    if (!isValidTag(temp)) {
        logger.warn('Invalid tag data, refusing to add');
        return null;
    }

    const newTag: ChatTag = {
        ...tag,
        id: Math.random().toString(36).slice(2),
        color: isValidColor(tag.color) ? tag.color : DEFAULT_COLOR,
        createdAt: tag.createdAt || Date.now(),
    };

    const state = getChatTags();
    saveChatTags({ enabled: state.enabled, tags: [...state.tags, newTag] });
    return newTag;
}

export function removeTag(id: string): void {
    const state = getChatTags();
    saveChatTags({ 
        enabled: state.enabled, 
        tags: state.tags.filter((t: ChatTag) => t.id !== id) 
    });
}

export function getTagByChatName(chatName: string): ChatTag | undefined {
    const state = getChatTags();
    if (state.tags.length === 0) return undefined;
    const normalized = chatName.trim().toLowerCase();
    if (!normalized) return undefined;
    for (const t of state.tags) {
        if (t.chatName.trim().toLowerCase() === normalized) return t;
    }
    return undefined;
}

export function invalidateChatTagsCache(): void {
    cached = null;
}