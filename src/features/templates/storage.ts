/*
* @author: potemk.in
* @brief: Persistence for quick reply templates with cached validation.
* @desc: Templates are validated once on read, cached until the next save.
*       This avoids re-running regex on every keystroke in the composer.
*/

import { storage } from '../../core/storage';
import { Template, TemplatesSettings } from './types';

const KEY = 'templates';
const MAX_CMD_LEN = 32;
const MAX_TEXT_LEN = 5000;

const EMPTY: TemplatesSettings = { templates: [], enabled: false };

let cached: TemplatesSettings | null = null;

function isValidTemplate(t: unknown): t is Template {
    if (!t || typeof t !== 'object') return false;
    const o = t as Record<string, unknown>;
    if (typeof o.id !== 'string' || !o.id || o.id.length > 64) return false;
    if (typeof o.command !== 'string' || !o.command.startsWith('/') || o.command.length > MAX_CMD_LEN) return false;
    if (typeof o.text !== 'string' || !o.text || o.text.length > MAX_TEXT_LEN) return false;
    if (o.createdAt !== undefined && typeof o.createdAt !== 'number') return false;
    return true;
}

function loadState(): TemplatesSettings {
    const d = storage.get<TemplatesSettings>(KEY);
    if (!d || typeof d !== 'object') return { ...EMPTY };
    return {
        enabled: typeof d.enabled === 'boolean' ? d.enabled : false,
        templates: Array.isArray(d.templates) ? d.templates.filter(isValidTemplate) : [],
    };
}

export function getTemplates(): TemplatesSettings {
    if (!cached) cached = loadState();
    return cached;
}

export function saveTemplates(s: TemplatesSettings): void {
    const safe: TemplatesSettings = {
        enabled: Boolean(s.enabled),
        templates: (s.templates || []).filter(isValidTemplate),
    };
    cached = safe;
    storage.set(KEY, safe);
}

export function addTemplate(t: Template): void {
    if (!isValidTemplate(t)) return;
    const s = getTemplates();
    saveTemplates({ enabled: s.enabled, templates: [...s.templates, t] });
}

export function removeTemplate(id: string): void {
    const s = getTemplates();
    saveTemplates({ enabled: s.enabled, templates: s.templates.filter(t => t.id !== id) });
}

export function updateTemplate(id: string, updates: Partial<Template>): void {
    const s = getTemplates();
    const i = s.templates.findIndex(t => t.id === id);
    if (i === -1) return;
    const merged = { ...s.templates[i], ...updates };
    if (!isValidTemplate(merged)) return;
    const next = s.templates.slice();
    next[i] = merged;
    saveTemplates({ enabled: s.enabled, templates: next });
}

export function getAllTemplates(): Template[] {
    return getTemplates().templates;
}

export function getTemplateByCommand(cmd: string): Template | undefined {
    if (!cmd) return undefined;
    const lower = cmd.toLowerCase();
    for (const t of getTemplates().templates) {
        if (t.command.toLowerCase() === lower) return t;
    }
    return undefined;
}

export function findTemplatesByCommand(cmd: string): Template[] {
    if (!cmd) return [];
    const lower = cmd.toLowerCase();
    const out: Template[] = [];
    for (const t of getTemplates().templates) {
        if (t.command.toLowerCase().startsWith(lower)) out.push(t);
    }
    return out;
}

export function generateTemplateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function clearAllTemplates(): void {
    saveTemplates({ ...EMPTY });
}

export function invalidateTemplatesCache(): void {
    cached = null;
}