/*
* @author: potemk.in
* @brief: Self-update checker — compares local CONFIG.version against remote @version.
* @desc: Uses AbortController to prevent hanging network requests. Parses the Tampermonkey header.
*/

import { CONFIG } from '../config';
import { logger } from './logger';

const UPDATE_URL = 'https://raw.githubusercontent.com/kiwinatra/kmax-builds/main/mod.min.user.js';
const TIMEOUT_MS = 5000;
const VERSION_REGEX = /^\/\/\s*@version\s+([^\s]+)/m;

export async function checkForUpdate(): Promise<boolean | null> {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
        const res = await fetch(UPDATE_URL, { 
            cache: 'no-store',
            signal: controller.signal 
        });
        
        if (!res.ok) {
            logger.warn(`Update check failed: HTTP ${res.status}`);
            return null;
        }
        
        const text = await res.text();
        const match = text.match(VERSION_REGEX);
        
        if (!match) {
            logger.warn('Could not parse @version from remote script');
            return null;
        }
        
        const remoteVersion = match[1].trim();
        const hasUpdate = remoteVersion !== CONFIG.version;
        
        logger.debug(`Update check: local=${CONFIG.version}, remote=${remoteVersion}, hasUpdate=${hasUpdate}`);
        
        return hasUpdate;
    } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') {
            logger.warn('Update check timed out');
        } else {
            logger.error('Update check error:', e);
        }
        return null;
    } finally {
        clearTimeout(timeoutId);
    }
}