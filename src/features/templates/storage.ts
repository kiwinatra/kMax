/*
* @author: potemk.in
* @brief: Persistence for quick reply templates with strict validation.
*/

import { storage } from '../../core/storage';
import { Template, TemplatesSettings } from './types';

const KEY = 'templates';
const MAX_CMD_LEN = 32;
const MAX_TEXT_LEN = 5000;

const def = (): TemplatesSettings => ({ templates: [], enabled: false });

/**
 * Проверяет, что шаблон безопасен и корректен.
 * Защищает от подмены localStorage и случайного мусора.
 */
function isValidTemplate(t: unknown): t is Template {
    if (!t || typeof t !== 'object') return false;
    const o = t as Record<string, unknown>;
    
    if (typeof o.id !== 'string' || !o.id || o.id.length > 64) return false;
    
    // Команда должна начинаться с / и не быть слишком длинной
    if (typeof o.command !== 'string' || !o.command.startsWith('/') || o.command.length > MAX_CMD_LEN) return false;
    
    // Текст не должен быть пустым или гигантским
    if (typeof o.text !== 'string' || !o.text || o.text.length > MAX_TEXT_LEN) return false;
    
    if (o.createdAt !== undefined && typeof o.createdAt !== 'number') return false;
    
    return true;
}

export function getTemplates(): TemplatesSettings {
    try {
        const d = storage.get<TemplatesSettings>(KEY);
        if (d && Array.isArray(d.templates)) {
            return {
                templates: d.templates.filter(isValidTemplate),
                enabled: typeof d.enabled === 'boolean' ? d.enabled : false
            };
        }
    } catch {}
    return def();
}

export function saveTemplates(s: TemplatesSettings): void {
    storage.set(KEY, {
        templates: (s.templates || []).filter(isValidTemplate),
        enabled: Boolean(s.enabled)
    });
}

export function addTemplate(t: Template): void {
    if (!isValidTemplate(t)) return;
    const s = getTemplates();
    s.templates.push(t);
    saveTemplates(s);
}

export function removeTemplate(id: string): void {
    const s = getTemplates();
    s.templates = s.templates.filter(t => t.id !== id);
    saveTemplates(s);
}

export function updateTemplate(id: string, updates: Partial<Template>): void {
    const s = getTemplates();
    const i = s.templates.findIndex(t => t.id === id);
    if (i === -1) return;
    const merged = { ...s.templates[i], ...updates };
    if (isValidTemplate(merged)) {
        s.templates[i] = merged;
        saveTemplates(s);
    }
}

export function getAllTemplates(): Template[] {
    return getTemplates().templates;
}

export function getTemplateByCommand(cmd: string): Template | undefined {
    if (!cmd) return undefined;
    const lower = cmd.toLowerCase();
    return getTemplates().templates.find(t => t.command.toLowerCase() === lower);
}

export function findTemplatesByCommand(cmd: string): Template[] {
    if (!cmd) return [];
    const lower = cmd.toLowerCase();
    return getTemplates().templates.filter(t => t.command.toLowerCase().startsWith(lower));
}

export function generateTemplateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function clearAllTemplates(): void {
    saveTemplates(def());
}