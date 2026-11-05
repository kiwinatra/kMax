/*
* @author: potemk.in
* @brief: Persistence for quick reply templates.
*/

import { storage } from '../../core/storage';
import { Template, TemplatesSettings } from './types';

const KEY = 'templates';
const def = (): TemplatesSettings => ({ templates: [], enabled: false });

export function getTemplates(): TemplatesSettings {
    try {
        const d = storage.get<TemplatesSettings>(KEY);
        if (d && Array.isArray(d.templates)) {
            return { templates: d.templates, enabled: typeof d.enabled === 'boolean' ? d.enabled : false };
        }
    } catch {}
    return def();
}

export function saveTemplates(s: TemplatesSettings): void {
    storage.set(KEY, s);
}

export function addTemplate(t: Template): void {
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
    s.templates[i] = { ...s.templates[i], ...updates };
    saveTemplates(s);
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