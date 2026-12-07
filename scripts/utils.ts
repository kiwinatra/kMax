// scripts/utils.ts
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import * as esbuild from 'esbuild';
import { csvDataPlugin } from './csv-loader';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const buildDir = path.join(rootDir, 'build');
const dataDir = path.join(rootDir, 'src', 'data');
const outputFile = path.join(buildDir, 'mod.user.js');
const outputMinFile = path.join(buildDir, 'mod.min.user.js');

const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'));

const SHA_START = '__KMOD_SHA_START__';
const SHA_END = '__KMOD_SHA_END__';
const SHA_STUB = SHA_START + SHA_END;
const SHA_REGEX = new RegExp(SHA_START + '[^"]*' + SHA_END, 'g');

function mkdir() {
    if (!fs.existsSync(buildDir)) fs.mkdirSync(buildDir, { recursive: true });
}

function cfg() {
    try {
        const c = fs.readFileSync(path.join(rootDir, 'src', 'config.ts'), 'utf-8');
        const n = c.match(/name:\s*['"]([^'"]+)['"]/);
        const a = c.match(/author:\s*['"]([^'"]+)['"]/);
        const s = c.match(/site:\s*['"]([^'"]+)['"]/);
        return {
            name: n ? n[1] : 'kMax Mod',
            version: pkg.version,
            author: a ? a[1] : 'kMax Team',
            site: s ? s[1] : 'max.ru',
        };
    } catch {
        return { name: 'kMax Mod', version: pkg.version, author: 'kMax Team', site: 'max.ru' };
    }
}

function size(p: string) {
    try { return (fs.statSync(p).size / 1024).toFixed(2); } catch { return '0'; }
}

function header() {
    const c = cfg();
    return `// ==UserScript==
// @name         ${c.name}
// @namespace    http://tampermonkey.net/
// @version      ${c.version}
// @description  Mod for ${c.site} with extra features
// @author       ${c.author}
// @match        *://*.${c.site}/*
// @match        *://${c.site}/*
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      raw.githubusercontent.com
// @run-at       document-start
// ==/UserScript==

`;
}

function shaFile(p: string) {
    return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function shaStub(s: string) {
    return crypto.createHash('sha256').update(s.replace(SHA_REGEX, SHA_STUB), 'utf-8').digest('hex');
}

function injectSha(outfile: string) {
    const bundle = fs.readFileSync(outfile, 'utf-8');
    let content = header() + bundle;
    const sha = shaStub(content);
    content = content.replace(SHA_REGEX, SHA_START + sha + SHA_END);
    fs.writeFileSync(outfile, content);
    console.log(`sha ${sha.slice(0, 12)}… | ${outfile} (${size(outfile)} KB)`);
}

function shaInjectPlugin(outfile: string, enabled: boolean): esbuild.Plugin {
    return {
        name: 'kmod-sha-inject',
        setup(b) {
            if (!enabled) return;
            b.onEnd((r) => {
                if (r.errors.length === 0 && fs.existsSync(outfile)) injectSha(outfile);
            });
        },
    };
}

function baseOptions(outfile: string, minify: boolean, sourcemap: boolean, sha: boolean): esbuild.BuildOptions {
    return {
        entryPoints: [path.join(rootDir, 'src', 'main.ts')],
        bundle: true,
        minify,
        sourcemap,
        outfile,
        format: 'iife',
        platform: 'browser',
        target: 'es2020',
        legalComments: 'none',
        define: {
            __PKG_VERSION__: JSON.stringify(pkg.version),
        },
        plugins: [
            csvDataPlugin({ dataDir }),
            shaInjectPlugin(outfile, sha),
        ],
    };
}

async function build(o: { minify?: boolean; sourcemap?: boolean } = {}): Promise<string | undefined> {
    const minify = o.minify !== false;
    const sourcemap = o.sourcemap === true;
    try {
        mkdir();
        const outfile = minify ? outputMinFile : outputFile;
        await esbuild.build(baseOptions(outfile, minify, sourcemap, true));
        return outfile;
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

async function watch(): Promise<void> {
    mkdir();
    const outfile = outputFile;
    const ctx = await esbuild.context(baseOptions(outfile, false, true, true));
    await ctx.watch();
    console.log(`watching → ${outfile}`);

    let timer: NodeJS.Timeout | null = null;
    const onChange = () => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
            console.log('data/*.csv changed, rebuilding…');
            ctx.rebuild().catch(e => console.error(e));
        }, 80);
    };

    if (fs.existsSync(dataDir)) {
        fs.watch(dataDir, { recursive: true }, onChange);
    }

    process.on('SIGINT', async () => {
        await ctx.dispose();
        process.exit(0);
    });
}

function clean() {
    if (fs.existsSync(buildDir)) {
        const f = fs.readdirSync(buildDir);
        for (const x of f) fs.rmSync(path.join(buildDir, x), { recursive: true, force: true });
        console.log(`cleaned ${f.length}`);
    }
}

async function full() {
    clean();
    await build({ minify: true, sourcemap: false });
}

async function dev() {
    await build({ minify: false, sourcemap: true });
}

function headerOnly() {
    const h = header();
    for (const file of [outputMinFile, outputFile]) {
        if (fs.existsSync(file)) {
            const c = fs.readFileSync(file, 'utf-8');
            fs.writeFileSync(file, h + c.replace(/\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==\n\n/, ''));
            console.log(`header: ${file}`);
        }
    }
}

function stats() {
    const c = cfg();
    console.log(`${c.name} v${c.version} | ${c.author} | ${c.site}`);
    let total = 0;
    for (const f of [outputMinFile, outputFile]) {
        if (fs.existsSync(f)) {
            const s = fs.statSync(f).size;
            total += s;
            console.log(`${f}: ${(s / 1024).toFixed(2)} KB`);
            console.log(`  full: ${shaFile(f)}`);
            console.log(`  stub: ${shaStub(fs.readFileSync(f, 'utf-8'))}`);
        } else {
            console.log(`${f}: missing`);
        }
    }
    if (total) console.log(`total: ${(total / 1024).toFixed(2)} KB`);
}

async function emulate() {
    if (!fs.existsSync(outputMinFile)) await build({ minify: true, sourcemap: false });
    try {
        const code = fs.readFileSync(outputMinFile, 'utf-8');
        const vm = await import('vm');
        const listeners = new Map<string, Function[]>();
        const noop = () => {};
        const nullFn = () => null;
        const arrFn = () => [];
        const addL = (e: string, h: Function) => {
            if (!listeners.has(e)) listeners.set(e, []);
            listeners.get(e)!.push(h);
        };
        const el = () => ({
            style: {}, classList: { add: noop, remove: noop, contains: () => false },
            appendChild: noop, remove: noop, addEventListener: noop, removeEventListener: noop,
            setAttribute: noop, getAttribute: nullFn, textContent: '', innerHTML: '',
            querySelector: nullFn, querySelectorAll: arrFn, getElementById: nullFn,
        });
        const ctx: any = {
            console, setTimeout, clearTimeout, setInterval, clearInterval,
            window: {
                addEventListener: addL, removeEventListener: noop, dispatchEvent: noop,
                location: { hostname: 'max.ru', href: 'https://max.ru/', pathname: '/', search: '', hash: '' },
                open: () => ({ document: { write: noop, close: noop }, focus: noop }),
                setTimeout, clearTimeout, setInterval, clearInterval,
                requestAnimationFrame: (cb: any) => setTimeout(cb, 16),
                cancelAnimationFrame: (id: any) => clearTimeout(id),
                performance: { now: Date.now }, navigator: { userAgent: 'Node.js' },
            },
            document: {
                createElement: el, querySelector: nullFn, querySelectorAll: arrFn, getElementById: nullFn,
                body: { appendChild: noop, querySelector: nullFn, querySelectorAll: arrFn },
                head: { appendChild: noop, querySelector: nullFn, querySelectorAll: arrFn },
                documentElement: { dataset: {} },
                addEventListener: addL, removeEventListener: noop, dispatchEvent: noop,
                readyState: 'complete', visibilityState: 'visible',
                createTreeWalker: () => ({ nextNode: nullFn }),
                createEvent: () => ({ initEvent: noop }),
                createTextNode: (t: string) => ({ textContent: t }),
            },
            localStorage: { getItem: nullFn, setItem: noop, removeItem: noop, clear: noop, length: 0, key: nullFn },
            sessionStorage: { getItem: nullFn, setItem: noop, removeItem: noop, clear: noop, length: 0, key: nullFn },
            MutationObserver: class { observe() {} disconnect() {} },
            requestAnimationFrame: (cb: any) => setTimeout(cb, 16),
            cancelAnimationFrame: (id: any) => clearTimeout(id),
            performance: { now: Date.now }, navigator: { userAgent: 'Node.js' },
            Event: class { type: string; constructor(t: string) { this.type = t; } },
            CustomEvent: class extends Event { detail: any; constructor(t: string, o?: any) { super(t); this.detail = o?.detail; } },
            alert: (m: string) => console.log('[ALERT]', m),
            confirm: (m: string) => { console.log('[CONFIRM]', m); return true; },
            prompt: (m: string) => { console.log('[PROMPT]', m); return null; },
            __BUILD_SHA__: 'dev',
        };
        const s = new vm.Script(`(function(){${code};return typeof window!=='undefined'&&window.kmod?window.kmod:null})()`);
        const kmod = s.runInNewContext(ctx);
        console.log(kmod ? `loaded: ${Object.keys(kmod).join(', ')}` : 'kmod not found');
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

function help() {
    console.log('build|watch|clean|header|full|dev|stats|emulate|help');
}

(async () => {
    const cmd = process.argv[2] || 'build';
    switch (cmd) {
        case 'build': await build({ minify: true, sourcemap: false }); break;
        case 'watch': await watch(); break;
        case 'clean': clean(); break;
        case 'header': headerOnly(); break;
        case 'full': await full(); break;
        case 'dev': await dev(); break;
        case 'stats': stats(); break;
        case 'emulate': await emulate(); break;
        default: help();
    }
})();