/*
* @author: potemk.in
* @brief: Adds a "Metadata" button to photo containers.
* @desc: Pure apply-based feature. Idempotent via WeakSet. Metadata cached by URL.
*/

import { logger } from '../../core/logger';
import { storage } from '../../core/storage';
import { qsa, createElement } from '../../core/dom';

const BTN_CLASS = 'kmod-metadata-btn';
const ACTIONS_SEL = 'div.actions.svelte-2k9gk6';
const CACHE_MAX = 100;

let isEnabled = false;
let processed = new WeakSet<HTMLElement>();
const cache = new Map<string, ImageMetadata>();

interface ImageMetadata {
    width: number; height: number;
    aspectRatio: string; format: string; url: string;
    fileSize?: number; fileSizeFormatted?: string; loadedAt: string;
}

function formatSize(b: number): string {
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    if (b < 1024 * 1024 * 1024) return (b / 1024 / 1024).toFixed(1) + ' MB';
    return (b / 1024 / 1024 / 1024).toFixed(2) + ' GB';
}

async function getMeta(img: HTMLImageElement): Promise<ImageMetadata> {
    const key = img.src;
    const cached = cache.get(key);
    if (cached) return cached;

    const m: ImageMetadata = {
        width: img.naturalWidth || img.width || 0,
        height: img.naturalHeight || img.height || 0,
        aspectRatio: 'N/A',
        format: 'Unknown',
        url: img.src,
        loadedAt: new Date().toLocaleString('ru-RU', {
            day: '2-digit', month: '2-digit', year: 'numeric',
            hour: '2-digit', minute: '2-digit', second: '2-digit',
        }),
    };

    if (m.width && m.height) m.aspectRatio = (m.width / m.height).toFixed(2);

    if (img.src) {
        const clean = img.src.split('?')[0];
        const ext = clean.split('.').pop()?.toUpperCase();
        if (ext && ext.length <= 5) m.format = ext;
    }

    try {
        const r = await fetch(img.src, { method: 'HEAD', cache: 'force-cache' });
        const cl = r.headers.get('content-length');
        if (cl) {
            const s = parseInt(cl);
            if (!isNaN(s) && s > 0) { m.fileSize = s; m.fileSizeFormatted = formatSize(s); }
        }
    } catch {}

    if (cache.size >= CACHE_MAX) {
        const first = cache.keys().next().value;
        if (first !== undefined) cache.delete(first);
    }
    cache.set(key, m);
    return m;
}

function buildHTML(m: ImageMetadata): string {
    const fields: Array<[string, unknown]> = [
        ['📐 Ширина', m.width], ['📏 Высота', m.height],
        ['🔄 Соотношение', m.aspectRatio], ['📁 Формат', m.format],
        ['💾 Размер', m.fileSizeFormatted], ['🕐 Загружено', m.loadedAt],
    ];
    let html = '';
    let has = false;
    for (const [label, value] of fields) {
        if (value === undefined || value === null || value === '' || value === 'N/A') continue;
        if (typeof value === 'number' && value === 0) continue;
        has = true;
        html += `<div class="field"><span class="label">${label}</span><span class="value">${String(value)}</span></div>`;
    }
    if (m.url) {
        has = true;
        html += `<div class="field"><span class="label">🔗 Ссылка</span><span class="value" data-copy="${m.url}" style="cursor:pointer;color:#60a5fa;">Копировать</span></div>`;
    }
    return has ? html : `<div class="empty">Нет доступных данных</div>`;
}

function openTab(m: ImageMetadata): void {
    const html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><title>📷 Metadata</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0d0d1a;color:#e0e0e0;display:flex;justify-content:center;align-items:center;min-height:100vh;padding:20px}
.container{background:#1a1a2e;border-radius:16px;padding:32px 40px;max-width:480px;width:100%;box-shadow:0 24px 80px rgba(0,0,0,.8);border:1px solid rgba(255,255,255,.06);animation:fadeIn .2s ease}
@keyframes fadeIn{from{opacity:0;transform:scale(.95)}to{opacity:1;transform:scale(1)}}
.header{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;padding-bottom:16px;border-bottom:1px solid rgba(255,255,255,.06)}
.header h1{font-size:20px;font-weight:600}
.header .close{color:#555;font-size:24px;cursor:pointer;padding:4px 8px;border-radius:4px;transition:all .2s;background:none;border:none}
.header .close:hover{color:#e0e0e0;background:rgba(255,255,255,.05)}
.field{display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.04)}
.field:last-child{border-bottom:none}
.field .label{color:#888;font-size:14px}
.field .value{color:#e0e0e0;font-size:14px;font-weight:500;word-break:break-all;max-width:200px;text-align:right}
.empty{color:#555;text-align:center;padding:40px 0;font-size:14px}
.footer{margin-top:16px;padding-top:16px;border-top:1px solid rgba(255,255,255,.04);display:flex;justify-content:flex-end}
.footer button{background:rgba(255,255,255,.06);border:none;color:#888;padding:6px 16px;border-radius:6px;font-size:13px;cursor:pointer;transition:all .2s}
.footer button:hover{background:rgba(255,255,255,.12);color:#e0e0e0}
</style></head>
<body><div class="container">
<div class="header"><h1>📷 Информация о фото</h1><button class="close" onclick="window.close()">✕</button></div>
<div id="content">${buildHTML(m)}</div>
<div class="footer"><button onclick="window.close()">Закрыть</button></div>
</div>
<script>
document.addEventListener('click',function(e){
  const el=e.target;
  if(el.dataset.copy){
    navigator.clipboard.writeText(el.dataset.copy).then(()=>{
      const o=el.textContent;el.textContent='✅ Скопировано!';
      setTimeout(()=>{el.textContent=o;},1500);
    });
  }
});
</script></body></html>`;

    try {
        const win = window.open('', '_blank');
        if (win) { win.document.write(html); win.document.close(); win.focus(); }
        else {
            logger.error('Не удалось открыть вкладку. Разрешите всплывающие окна.');
            alert('⚠️ Разрешите всплывающие окна для этого сайта, чтобы увидеть метаданные.');
        }
    } catch (e) {
        logger.error('Ошибка при открытии вкладки:', e);
    }
}

function findContainers(): HTMLElement[] {
    const actions = qsa<HTMLElement>(ACTIONS_SEL);
    const result: HTMLElement[] = [];
    for (const a of actions) {
        const img = a.querySelector('img');
        if (img && img.src) result.push(a);
    }
    if (result.length > 0) return result;

    const unique = new Set<HTMLElement>();
    for (const img of document.querySelectorAll('img')) {
        if (!img.src) continue;
        let p = img.parentElement;
        let d = 0;
        while (p && d < 5) {
            if (p.classList.contains('actions')) { unique.add(p as HTMLElement); break; }
            p = p.parentElement;
            d++;
        }
    }
    return Array.from(unique);
}

function addButton(container: HTMLElement): boolean {
    if (container.querySelector(`.${BTN_CLASS}`) || processed.has(container)) return false;
    const img = container.querySelector('img') as HTMLImageElement | null;
    if (!img || !img.src) return false;
    if (!img.complete || img.naturalWidth === 0) {
        img.addEventListener('load', () => { if (isEnabled) addButton(container); }, { once: true });
        return false;
    }

    processed.add(container);

    const button = createElement('button', {
        className: `button button--small button--ghost svelte-15dnyr ${BTN_CLASS}`,
        attrs: { title: 'Показать метаданные фото' },
        events: {
            click: async (e) => {
                e.stopPropagation();
                const btn = e.currentTarget as HTMLElement;
                const span = btn.querySelector('.content') as HTMLElement | null;
                if (span) { span.textContent = '⏳ Загрузка...'; span.style.opacity = '0.5'; }
                try {
                    openTab(await getMeta(img));
                } catch (err) {
                    logger.error('Ошибка получения метаданных:', err);
                    if (span) {
                        span.textContent = '❌ Ошибка';
                        span.style.color = '#ed4245';
                        setTimeout(() => {
                            span.textContent = 'Metadata';
                            span.style.color = '';
                            span.style.opacity = '';
                        }, 2000);
                    }
                } finally {
                    if (span && span.textContent !== '❌ Ошибка') {
                        span.textContent = 'Metadata';
                        span.style.opacity = '';
                    }
                }
            },
        },
    });
    button.appendChild(createElement('span', { className: 'content svelte-15dnyr', text: 'Metadata' }));
    container.appendChild(button);
    return true;
}

function processPage(): void {
    if (!isEnabled || !storage.getBoolean('showMetadata')) return;
    const containers = findContainers();
    if (containers.length === 0) return;
    let added = 0;
    for (const c of containers) if (addButton(c)) added++;
    if (added > 0) logger.debug(`📷 Added ${added} metadata buttons`);
}

function removeAll(): void {
    document.querySelectorAll(`.${BTN_CLASS}`).forEach(b => b.remove());
    processed = new WeakSet();
    cache.clear();
}

export function apply(): void {
    storage.getBoolean('showMetadata') ? processPage() : removeAll();
}

export function enable(): void {
    if (isEnabled) return;
    isEnabled = true;
    logger.info('📷 Metadata button enabled');
    processPage();
}

export function disable(): void {
    if (!isEnabled) return;
    isEnabled = false;
    removeAll();
    logger.info('📷 Metadata button disabled');
}

export function toggle(): boolean {
    const next = !storage.getBoolean('showMetadata');
    storage.setBoolean('showMetadata', next);
    next ? enable() : disable();
    return next;
}

export function isFeatureEnabled(): boolean { return isEnabled; }