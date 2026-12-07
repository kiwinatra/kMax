/*
* @author: potemk.in
* @brief: Lightweight logger with level filtering and zero-cost disabled paths.
* @desc: debug/info silent unless kmod_debug flag or logView is active.
*       warn/error always print.
*/

import { storage } from './storage';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const PREFIX = '[KMAX]';
const COLORS: Record<LogLevel, string> = {
    debug: '#888', info: '#4ade80', warn: '#fbbf24', error: '#f87171',
};

let enabled = true;
let verbose: boolean | null = null;
let verboseAt = 0;
const VERBOSE_TTL = 1000;

function isVerbose(): boolean {
    if (!enabled) return false;
    const now = Date.now();
    if (verbose !== null && now - verboseAt < VERBOSE_TTL) return verbose;
    try {
        verbose = localStorage.getItem('kmod_debug') === 'true' || storage.getBoolean('logView');
    } catch {
        verbose = false;
    }
    verboseAt = now;
    return verbose;
}

export function refreshLogger(): void {
    verbose = null;
}

function print(level: LogLevel, args: unknown[]): void {
    if (!enabled) return;
    
    const isDev = level === 'debug' || level === 'info';
    if (isDev && !isVerbose()) return;

    const color = COLORS[level];
    const method = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
    
    // Используем console.log с форматированием, чтобы не вызывать console.warn для warn, если это не нужно
    method.call(console, `%c${PREFIX}`, `color:${color};font-weight:bold`, ...args);
}

export const logger = {
    setEnabled(v: boolean): void {
        enabled = v;
        if (!v) verbose = false;
    },

    debug(...a: unknown[]): void {
        print('debug', a);
    },

    info(...a: unknown[]): void {
        print('info', a);
    },

    warn(...a: unknown[]): void {
        print('warn', a);
    },

    error(...a: unknown[]): void {
        print('error', a);
    },

    log(level: LogLevel, ...a: unknown[]): void {
        print(level, a);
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
        if (err.stack) console.error(`${PREFIX} Stack:`, err.stack);
    },

    time(label: string, fn: () => void): void {
        if (!enabled || !isVerbose()) {
            fn();
            return;
        }
        const tag = `${PREFIX} ${label}`;
        console.time(tag);
        try {
            fn();
        } finally {
            console.timeEnd(tag);
        }
    },

    async timeAsync<T>(label: string, fn: () => Promise<T>): Promise<T> {
        if (!enabled || !isVerbose()) {
            return fn();
        }
        const tag = `${PREFIX} ${label}`;
        console.time(tag);
        try {
            return await fn();
        } finally {
            console.timeEnd(tag);
        }
    },
};

export default logger;