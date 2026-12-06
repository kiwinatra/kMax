import fs from 'fs';
import path from 'path';
import type { Plugin } from 'esbuild';

export interface CsvPluginOptions {
    dataDir: string;
    virtualId?: string;
}

const DEFAULT_VIRTUAL = 'virtual:kmod-data';
const NAMESPACE = 'kmod-csv';

export function csvDataPlugin(opts: CsvPluginOptions): Plugin {
    const dataDir = opts.dataDir;
    const virtualId = opts.virtualId ?? DEFAULT_VIRTUAL;
    const resolvedId = '\0' + virtualId;
    const filter = new RegExp('^' + escapeRegExp(virtualId) + '$');

    return {
        name: 'kmod-csv-data',
        setup(build) {
            build.onResolve({ filter }, () => ({ path: resolvedId, namespace: NAMESPACE }));
            build.onLoad({ filter: /.*/, namespace: NAMESPACE }, (args) => {
                if (args.path !== resolvedId) return;
                return { contents: generateModule(dataDir), loader: 'ts', resolveDir: dataDir };
            });
        },
    };
}

function escapeRegExp(s: string): string {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function readCsv(file: string): string[][] {
    const raw = fs.readFileSync(file, 'utf-8').replace(/^\uFEFF/, '');
    const rows: string[][] = [];
    let row: string[] = [];
    let field = '';
    let inQuotes = false;
    for (let i = 0; i < raw.length; i++) {
        const c = raw[i];
        if (inQuotes) {
            if (c === '"') {
                if (raw[i + 1] === '"') { field += '"'; i++; }
                else inQuotes = false;
            } else field += c;
        } else if (c === '"') inQuotes = true;
        else if (c === ';' || c === ',') { row.push(field); field = ''; }
        else if (c === '\n') {
            row.push(field); field = '';
            if (row.length > 1 || row[0] !== '') rows.push(row);
            row = [];
        } else if (c !== '\r') field += c;
    }
    if (field !== '' || row.length > 0) {
        row.push(field);
        if (row.length > 1 || row[0] !== '') rows.push(row);
    }
    return rows;
}

function coerce(v: string): string | number | boolean {
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (v !== '' && !isNaN(Number(v))) return Number(v);
    return v;
}

function buildOffsets(rows: string[][]): Record<string, unknown> {
    const out: Record<string, any> = {};
    for (let i = 1; i < rows.length; i++) {
        const [p, rawVal] = rows[i];
        if (!p || rawVal === undefined) continue;
        const parts = p.split('.');
        let cur: any = out;
        for (let j = 0; j < parts.length - 1; j++) {
            const seg = parts[j];
            if (typeof cur[seg] !== 'object' || cur[seg] === null) cur[seg] = {};
            cur = cur[seg];
        }
        const last = parts[parts.length - 1];
        const val = coerce(rawVal);
        if (last in cur) {
            if (!Array.isArray(cur[last])) cur[last] = [cur[last]];
            cur[last].push(val);
        } else cur[last] = val;
    }
    return out;
}

function generateModule(dataDir: string): string {
    const offsets = buildOffsets(readCsv(path.join(dataDir, 'offsets.csv')));

    const betas: string[] = [];
    const betaRows = readCsv(path.join(dataDir, 'beta_testers.csv'));
    for (let i = 1; i < betaRows.length; i++) {
        const v = betaRows[i][0];
        if (v) betas.push(v);
    }

    const fonts: { system: any[]; google: any[] } = { system: [], google: [] };
    const fontRows = readCsv(path.join(dataDir, 'fonts.csv'));
    for (let i = 1; i < fontRows.length; i++) {
        const [category, value, label, labelKey, url] = fontRows[i];
        if (!category || !value) continue;
        const item: any = { value, label, labelKey };
        if (url) item.url = url;
        if (category === 'system') fonts.system.push(item);
        else if (category === 'google') fonts.google.push(item);
    }

    return [
        `export const OFFSETS = ${JSON.stringify(offsets)} satisfies Record<string, unknown>;`,
        `export const BETA_TESTERS = ${JSON.stringify(betas)} satisfies readonly string[];`,
        `export interface SystemFont { readonly value: string; readonly label: string; readonly labelKey: string; }`,
        `export interface GoogleFont extends SystemFont { readonly url: string; }`,
        `export type FontOption = SystemFont | GoogleFont;`,
        `export type FontCategory = 'system' | 'google';`,
        `export const FONTS = ${JSON.stringify(fonts)} satisfies { system: readonly SystemFont[]; google: readonly GoogleFont[] };`,
        `export default { OFFSETS, BETA_TESTERS, FONTS };`,
    ].join('\n');
}