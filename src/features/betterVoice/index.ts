// src/features/betterVoice/index.ts
import { logger } from '../../core/logger';
import { storage } from '../../core/storage';
import { ObserverBatch } from '../../core/observer';

const STYLE_ID = 'kmod-voice-styles';
const ANIM_ATTR = 'data-kmod-animated';

let isEnabled = false;

const CSS = `
/* Оформление текста расшифровки */
.attachAudio .transcription {
    white-space: pre-wrap !important;
    word-break: break-word !important;
    line-height: 1.5 !important;
    font-size: 13.5px !important;
    font-weight: 400 !important;
    color: inherit !important;
    margin-top: 6px !important;
    max-height: 200px !important;
    overflow-y: auto !important;
    padding: 10px 12px !important;
    border-radius: 12px !important;
    background: rgba(255, 255, 255, 0.04) !important;
    border: 1px solid rgba(255, 255, 255, 0.06) !important;
    user-select: text !important;
    cursor: text !important;
    display: block !important;
    box-sizing: border-box !important;
}

/* Красивый тонкий скроллбар */
.attachAudio .transcription::-webkit-scrollbar {
    width: 4px !important;
}
.attachAudio .transcription::-webkit-scrollbar-track {
    background: transparent !important;
}
.attachAudio .transcription::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.15) !important;
    border-radius: 4px !important;
}
.attachAudio .transcription::-webkit-scrollbar-thumb:hover {
    background: rgba(255, 255, 255, 0.25) !important;
}
`;

function ensureStyles(): void {
    if (document.getElementById(STYLE_ID)) return;
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
}

function removeStyles(): void {
    document.getElementById(STYLE_ID)?.remove();
}

function animateTranscriptions(): void {
    // Ищем все новые блоки расшифровки, которые еще не анимированы
    const els = document.querySelectorAll(`.attachAudio .transcription:not([${ANIM_ATTR}])`);
    
    for (let i = 0; i < els.length; i++) {
        const tx = els[i] as HTMLElement;
        
        // Помечаем, чтобы не анимировать повторно при скролле или других мутациях
        tx.setAttribute(ANIM_ATTR, '1');
        
        if (!tx.isConnected) continue;

        // Измеряем реальную высоту (с учетом padding и border)
        const height = tx.offsetHeight;
        if (height === 0) continue;

        // Начальное состояние для анимации (сжато в точку)
        tx.style.overflow = 'hidden';
        tx.style.height = '0px';
        tx.style.opacity = '0';
        tx.style.marginTop = '0px';
        tx.style.paddingTop = '0px';
        tx.style.paddingBottom = '0px';
        tx.style.borderTopWidth = '0px';
        tx.style.borderBottomWidth = '0px';

        // Принудительный reflow, чтобы браузер зафиксировал начальное состояние
        void tx.offsetHeight;

        // Включаем плавный переход
        tx.style.transition = 'height 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease, margin-top 0.3s ease, padding 0.3s ease, border-width 0.3s ease';

        // Конечное состояние (возвращаем к значениям из CSS)
        tx.style.height = height + 'px';
        tx.style.opacity = '1';
        tx.style.marginTop = ''; 
        tx.style.paddingTop = '';
        tx.style.paddingBottom = '';
        tx.style.borderTopWidth = '';
        tx.style.borderBottomWidth = '';

        // Очищаем инлайн-стили после завершения анимации, чтобы текст мог тянуться дальше
        setTimeout(() => {
            if (!tx.isConnected) return;
            tx.style.transition = '';
            tx.style.height = '';
            tx.style.overflow = '';
            tx.style.opacity = '';
        }, 350);
    }
}

export function apply(batch?: ObserverBatch): void {
    if (!storage.getBoolean('betterVoice')) return;
    ensureStyles();
    animateTranscriptions();
}

export function enable(): void {
    if (isEnabled) return;
    isEnabled = true;
    ensureStyles();
    animateTranscriptions();
    logger.info('betterVoice enabled');
}

export function disable(): void {
    if (!isEnabled) return;
    isEnabled = false;
    removeStyles();
    // Снимаем атрибут, чтобы при повторном включении фичи анимация сработала заново
    document.querySelectorAll(`.attachAudio .transcription[${ANIM_ATTR}]`).forEach(el => el.removeAttribute(ANIM_ATTR));
    logger.info('betterVoice disabled');
}

export function isFeatureEnabled(): boolean { 
    return isEnabled; 
}