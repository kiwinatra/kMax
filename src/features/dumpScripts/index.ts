/*
* @author: potemk.in
* @brief: Dump all <script> tags into a beautified ZIP.
* @desc: Lazy-loads beautify + JSZip from CDN. Caches promises.
*/

import { logger } from '../../core/logger';

interface ScriptInfo { src: string | null; content: string; type: string; isInline: boolean; index: number; }

const BEAUTIFY_URLS = [
    'https://cdnjs.cloudflare.com/ajax/libs/js-beautify/1.14.11/beautify.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/js-beautify/1.14.11/beautify-css.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/js-beautify/1.14.11/beautify-html.min.js',
];
const JSZIP_URL = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';

let beautifyP: Promise<void> | null = null;
let jszipP: Promise<void> | null = null;

function loadScript(src: string): Promise<void> {
    return new Promise((res, rej) => {
        const el = document.createElement('script');
        el.src = src;
        el.onload = () => res();
        el.onerror = () => rej(new Error(`Failed to load: ${src}`));
        document.head.appendChild(el);
    });
}

function ensureBeautify(): Promise<void> {
    if (!beautifyP) {
        beautifyP = (async () => { for (const u of BEAUTIFY_URLS) await loadScript(u); })()
            .catch(e => { logger.error('Failed to load beautify:', e); beautifyP = null; throw e; });
    }
    return beautifyP;
}

function ensureJSZip(): Promise<void> {
    if (!jszipP) {
        jszipP = loadScript(JSZIP_URL).catch(e => { logger.error('Failed to load JSZip:', e); jszipP = null; throw e; });
    }
    return jszipP;
}

function collect(): ScriptInfo[] {
    const r: ScriptInfo[] = [];
    document.querySelectorAll('script').forEach((el, i) => {
        const src = el.src || null;
        const isInline = !src;
        r.push({ src, content: isInline ? el.textContent || '' : '', type: el.type || 'text/javascript', isInline, index: i });
    });
    return r;
}

async function fetchExt(src: string): Promise<string> {
    try {
        const r = await fetch(src, { cache: 'force-cache' });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return await r.text();
    } catch (e) {
        logger.warn(`Failed to fetch script: ${src}`, e);
        return `// Failed to fetch: ${src}\n// Error: ${e}`;
    }
}

interface BWin extends Window {
    js_beautify?: (c: string, o?: Record<string, unknown>) => string;
    beautify?: (c: string) => string;
}

function beautify(c: string): string {
    const w = window as BWin;
    try {
        if (typeof w.js_beautify === 'function') {
            return w.js_beautify(c, { indent_size: 2, indent_char: ' ', preserve_newlines: true, max_preserve_newlines: 2, wrap_line_length: 120 });
        }
        if (typeof w.beautify === 'function') return w.beautify(c);
        return c;
    } catch (e) {
        logger.warn('Beautify failed', e);
        return c;
    }
}

export async function dumpScripts(): Promise<void> {
    logger.info('🔍 Starting script dump...');
    try {
        await ensureBeautify();
        await ensureJSZip();

        const JSZip = (window as any).JSZip;
        if (!JSZip) throw new Error('JSZip library not loaded');

        const infos = collect();
        logger.info(`📦 Found ${infos.length} script tags`);
        const zip = new JSZip();

        const inlines = infos.filter(s => s.isInline);
        for (const s of inlines) {
            if (s.content.trim()) zip.file(`inline_${String(s.index).padStart(3, '0')}.js`, beautify(s.content));
        }

        const externals = infos.filter(s => !s.isInline && s.src);
        logger.info(`📡 Fetching ${externals.length} external scripts...`);
        for (const s of externals) {
            if (!s.src) continue;
            const content = await fetchExt(s.src);
            const url = new URL(s.src, window.location.href);
            const parts = url.pathname.split('/');
            const filename = parts[parts.length - 1] || 'script.js';
            zip.file(`external_${filename}`, beautify(content));
        }

        const infoTxt = [
            '// Page Info', '// =========',
            `// URL: ${window.location.href}`,
            `// Title: ${document.title}`,
            `// Timestamp: ${new Date().toISOString()}`,
            `// Total Scripts: ${infos.length}`,
            `// Inline: ${inlines.length}`,
            `// External: ${externals.length}`,
            '', '// SCRIPT LIST:',
            ...infos.map((s, i) => `// [${i}] ${s.isInline ? 'inline' : 'external'}: ${s.src || 'N/A'}`),
        ].join('\n');
        zip.file('info.txt', infoTxt);

        logger.info('📦 Generating ZIP archive...');
        const data = await zip.generateAsync({ type: 'arraybuffer' });
        const blob = new Blob([data], { type: 'application/zip' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.download = `scripts_${new Date().toISOString().replace(/[:.]/g, '-')}.zip`;
        a.href = url;
        a.click();
        URL.revokeObjectURL(url);
        logger.info(`✅ Archive downloaded: ${Object.keys(zip.files).length} files, ${(data.byteLength / 1024).toFixed(2)} KB`);
    } catch (e) {
        logger.error('Script dump failed:', e);
    }
}

export default dumpScripts;