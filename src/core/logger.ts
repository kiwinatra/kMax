/*
* @author: potemk.in
* @brief: Lightweight logger with level filtering and zero-cost disabled paths.
* @desc: debug/info silent unless kmod_debug flag or logView is active.
*       warn/error always print. No %c styles built when level is off.
*/

import { storage } from './storage';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const PREFIX = '[KMOD]';
const COLORS: Record<LogLevel, string> = {
    debug: '#888', info: '#4ade80', warn: '#fbbf24', error: '#f87171',
};

let enabled = true;
let verbose: boolean | null = null;
let verboseAt = 0;

function isVerbose(): boolean {
    const now = Date.now();
    if (verbose !== null && now - verboseAt < 1000) return verbose;
    try {
        verbose =
            localStorage.getItem('kmod_debug') === 'true' ||
            storage.getBoolean('logView');
    } catch {
        verbose = false;
    }
    verboseAt = now;
    return verbose;
}

export function refreshLogger(): void {
    verbose = null;
}

export const logger = {
    setEnabled(v: boolean): void {
        enabled = v;
    },

    debug(...a: unknown[]): void {
        if (enabled && isVerbose()) console.log(`%c${PREFIX}`, `color:${COLORS.debug};font-weight:bold`, ...a);
    },

    info(...a: unknown[]): void {
        if (enabled && isVerbose()) console.log(`%c${PREFIX}`, `color:${COLORS.info};font-weight:bold`, ...a);
    },

    warn(...a: unknown[]): void {
        if (enabled) console.warn(`%c${PREFIX}`, `color:${COLORS.warn};font-weight:bold`, ...a);
    },

    error(...a: unknown[]): void {
        if (enabled) console.error(`%c${PREFIX}`, `color:${COLORS.error};font-weight:bold`, ...a);
    },

    log(level: LogLevel, ...a: unknown[]): void {
        if (!enabled) return;
        if ((level === 'debug' || level === 'info') && !isVerbose()) return;
        const m = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
        m.call(console, `%c${PREFIX}`, `color:${COLORS[level]};font-weight:bold`, ...a);
    },

    group(label: string): void {
        if (enabled && isVerbose()) console.group(`${PREFIX} ${label}`);
    },

    groupEnd(): void {
        if (enabled && isVerbose()) console.groupEnd();
    },

    table(data: unknown): void {
        if (enabled && isVerbose()) console.table(data);
    },

    errorWithStack(err: Error, ctx?: string): void {
        if (!enabled) return;
        console.error(`${PREFIX} ${ctx || 'Error'}:`, err);
        if (err.stack) console.debug(`${PREFIX} Stack:`, err.stack);
    },

    time(label: string, fn: () => void): void {
        if (!enabled || !isVerbose()) return fn();
        const tag = `${PREFIX} ${label}`;
        console.time(tag);
        try { fn(); } finally { console.timeEnd(tag); }
    },

    async timeAsync<T>(label: string, fn: () => Promise<T>): Promise<T> {
        if (!enabled || !isVerbose()) return fn();
        const tag = `${PREFIX} ${label}`;
        console.time(tag);
        try { return await fn(); } finally { console.timeEnd(tag); }
    },
};

export default logger;