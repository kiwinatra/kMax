/*
* @author: potemk.in
* @brief: Self-update checker — compares local CONFIG.version against remote @version.
* @desc: Prefers GM_xmlhttpRequest (bypasses CSP connect-src), falls back to fetch.
*/

import { CONFIG } from '../config';
import { logger } from './logger';

const UPDATE_URL = 'https://raw.githubusercontent.com/kiwinatra/kmax-builds/main/mod.min.user.js';
const TIMEOUT_MS = 5000;
const VERSION_REGEX = /^\/\/\s*@version\s+([^\s]+)/m;

interface GMResponse {
    status: number;
    responseText: string;
}

type GMRequest = (opts: {
    method: string;
    url: string;
    timeout?: number;
    onload?: (res: GMResponse) => void;
    onerror?: () => void;
    ontimeout?: () => void;
}) => void;

declare const GM_xmlhttpRequest: GMRequest | undefined;

function fetchViaGM(url: string): Promise<string> {
    return new Promise((resolve, reject) => {
        if (typeof GM_xmlhttpRequest !== 'function') {
            reject(new Error('GM_xmlhttpRequest unavailable'));
            return;
        }
        GM_xmlhttpRequest({
            method: 'GET',
            url,
            timeout: TIMEOUT_MS,
            onload: (res) => {
                if (res.status >= 200 && res.status < 300) {
                    resolve(res.responseText);
                } else {
                    reject(new Error(`HTTP ${res.status}`));
                }
            },
            onerror: () => reject(new Error('Network error')),
            ontimeout: () => reject(new Error('Timeout')),
        });
    });
}

async function fetchViaBrowser(url: string): Promise<string> {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
        const res = await fetch(url, { cache: 'no-store', signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.text();
    } finally {
        clearTimeout(timeoutId);
    }
}

export async function checkForUpdate(): Promise<boolean | null> {
    try {
        const text = typeof GM_xmlhttpRequest === 'function'
            ? await fetchViaGM(UPDATE_URL)
            : await fetchViaBrowser(UPDATE_URL);

        const match = text.match(VERSION_REGEX);
        if (!match) {
            logger.warn('Could not parse @version from remote script');
            return null;
        }

        const remoteVersion = match[1].trim();
        const hasUpdate = remoteVersion !== CONFIG.version;
        logger.debug(`Update check: local=${CONFIG.version}, remote=${remoteVersion}`);
        return hasUpdate;
    } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        logger.warn(`Update check failed: ${msg}`);
        return null;
    }
}