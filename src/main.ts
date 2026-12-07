/*
* @author: potemk.in
* @brief: Application bootstrap — init, feature application, DOM watcher, global API, error handling.
* @desc: Wires config, locales, storage, registry, UI, and the centralized observer.
*       Uses batch-based observer so features receive only what changed.
*/

import { CONFIG } from './config';
import { locales, getLocale, initLocale } from './locales';
import { logger } from './core/logger';
import { storage } from './core/storage';
import { watchDOM, ObserverBatch } from './core/observer';
import {
    applyAllFeatures,
    applyFeature,
    applyOnMutations,
    isFeatureEnabled,
    toggleFeature,
} from './registry';
import { createVersionBadge } from './ui/versionBadge';
import { waitForSettingsAndCreateButtons } from './ui/buttons';
import { openSettingsModal } from './ui/settingsModal';
import { showLoader, hideLoader, showCrashScreen, isCrashScreenActive } from './ui/loader';
import { whenIdle } from './core/performance';
import { applyStoredFont } from './features/changeFont';

const MAX_ATTEMPTS = 3;
const INIT_DELAY_MS = 1000;
const SAFE_MODE_KEY = 'kmod_safe_mode';

let initialized = false;
let initPromise: Promise<void> | null = null;
let unwatchDom: (() => void) | null = null;
let globalErrorHandler: ((e: ErrorEvent) => void) | null = null;
let globalRejectionHandler: ((e: PromiseRejectionEvent) => void) | null = null;
let unloadHandler: (() => void) | null = null;

function isMaxSite(): boolean {
    try { return window.location.hostname.includes('max.ru'); } catch { return false; }
}

function safeApplyAll(): void {
    try { applyAllFeatures(); } catch (e) { logger.error('Failed to apply all features:', e); }
}

function handleMutations(batch: ObserverBatch): void {
    try { applyOnMutations(batch); } catch (e) { logger.error('Error in mutation handler:', e); }
}

async function init(): Promise<void> {
    if (initialized) { logger.debug('Already initialized'); return; }
    if (initPromise) { logger.debug('Init in progress, waiting...'); return initPromise; }

    initPromise = (async () => {
        let attempts = 0;
        while (attempts < MAX_ATTEMPTS) {
            try {
                attempts++;
                await doInit();
                initialized = true;
                logger.info(`${CONFIG.name} v${CONFIG.version} initialized successfully`);
                return;
            } catch (e) {
                logger.error(`Init attempt ${attempts}/${MAX_ATTEMPTS} failed:`, e);
                if (attempts >= MAX_ATTEMPTS) throw e;
                await new Promise(r => setTimeout(r, 500 * attempts));
            }
        }
    })();

    return initPromise;
}

async function doInit(): Promise<void> {
    if (!isMaxSite()) logger.warn('Mod is not running on max.ru. Some features may not work.');

    initLocale();
    logger.info(`Locale: ${getLocale('settingsTitle')}`);

    safeApplyAll();

    try { createVersionBadge(CONFIG.version); } catch (e) { logger.error('Failed to create version badge:', e); }

    try { whenIdle(() => waitForSettingsAndCreateButtons(), 2000); } catch (e) {
        logger.error('Failed to create settings buttons:', e);
    }

    if (!unwatchDom) {
        unwatchDom = watchDOM(handleMutations);
        logger.debug('DOM watcher started');
    }

    setupGlobalAPI();
    applyStoredFont();
    hideLoader();
    logger.info('Mod initialized');
}

function setupGlobalAPI(): void {
    if (typeof window === 'undefined') return;

    const api = Object.freeze({
        config: Object.freeze(CONFIG),
        storage,
        locales,
        getLocale,
        utils: Object.freeze({ logger }),
        features: Object.freeze({ 
            toggleFeature, 
            isFeatureEnabled, 
            applyFeature, 
            applyAllFeatures: safeApplyAll 
        }),
        ui: Object.freeze({ openSettingsModal }),
        version: CONFIG.version,
    });

    (window as any).kmod = api;
    logger.debug('Global API available: window.kmod');
}

declare global {
    interface Window {
        kmod: {
            config: typeof CONFIG;
            storage: typeof storage;
            locales: typeof locales;
            getLocale: typeof getLocale;
            utils: { logger: typeof logger };
            features: {
                toggleFeature: typeof toggleFeature;
                isFeatureEnabled: typeof isFeatureEnabled;
                applyFeature: typeof applyFeature;
                applyAllFeatures: typeof applyAllFeatures;
            };
            ui: { openSettingsModal: typeof openSettingsModal };
            version: string;
        };
    }
}

function setupErrorHandling(): void {
    if (typeof window === 'undefined') return;

    globalErrorHandler = (event: ErrorEvent) => {
        const message = event.message || '';
        const filename = event.filename || '';
        const isKmodError =
            message.includes('kmod') || message.includes('kMax') || message.includes('KMOD') ||
            filename.includes('kmod') || filename.includes('kMax');
        if (isKmodError && !isCrashScreenActive()) {
            hideLoader();
            showCrashScreen({
                title: 'Критическая ошибка мода',
                message: 'В работе мода произошла непредвиденная ошибка.',
                error: event.error || event.message,
                details: `${event.filename}:${event.lineno}:${event.colno}`,
            });
        }
    };
    window.addEventListener('error', globalErrorHandler);

    globalRejectionHandler = (event: PromiseRejectionEvent) => {
        const reason = event.reason;
        const reasonStr = String(reason || '');
        const stack = reason && typeof reason === 'object' ? reason.stack || '' : '';
        const isKmodRejection =
            stack.includes('kmod') || stack.includes('kMax') ||
            reasonStr.includes('kmod') || reasonStr.includes('kMax');
        if (isKmodRejection && !isCrashScreenActive()) {
            hideLoader();
            showCrashScreen({
                title: 'Необработанная ошибка',
                message: 'В работе мода произошла непредвиденная ошибка.',
                error: reason,
            });
        }
    };
    window.addEventListener('unhandledrejection', globalRejectionHandler);

    unloadHandler = () => {
        if (unwatchDom) { unwatchDom(); unwatchDom = null; }
        if (globalErrorHandler) { window.removeEventListener('error', globalErrorHandler); globalErrorHandler = null; }
        if (globalRejectionHandler) { window.removeEventListener('unhandledrejection', globalRejectionHandler); globalRejectionHandler = null; }
        logger.debug('Cleanup completed');
    };
    window.addEventListener('beforeunload', unloadHandler);
}

function startApp(): void {
    if (typeof window === 'undefined') return;

    showLoader();

    const safeMode = localStorage.getItem(SAFE_MODE_KEY) === 'true';

    if (safeMode) {
        console.warn('[KMOD] Safe mode enabled — skipping initialization');
        setTimeout(() => {
            hideLoader();
            showCrashScreen({
                title: 'Безопасный режим',
                message: 'Мод отключен в безопасном режиме. Чтобы включить снова — удалите kmod_safe_mode из localStorage.',
            });
        }, 500);
        return;
    }

    console.log(
        `%c${CONFIG.name} v${CONFIG.version}\n` +
        `%cНеофициальный сторонний мод. Не связан с ООО "МАХ" и разработчиками max.ru.\n` +
        `Использование может нарушать Пользовательское соглашение сервиса.\n` +
        `Все риски, включая блокировку аккаунта, пользователь берёт на себя.\n` +
        `Исходный код: github.com/kiwinatra/kmax-builds`,
        'color:#4ade80;font-size:16px;font-weight:bold;',
        'color:#9ca3af;font-size:12px;line-height:1.6;'
    );

    setupErrorHandling();

    const onReady = (): void => {
        whenIdle(() => {
            init().catch(e => {
                hideLoader();
                showCrashScreen({
                    title: 'Ошибка инициализации',
                    message: 'Мод не смог загрузиться. Попробуйте перезагрузить страницу или отключить мод.',
                    error: e,
                    details: `Попытка инициализации на ${window.location.hostname}`,
                });
            });
        }, INIT_DELAY_MS);
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', onReady, { once: true });
    } else {
        onReady();
    }
}

// Запуск приложения
startApp();

export { init, isMaxSite, handleMutations };