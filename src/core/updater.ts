/*
* @author: potemk.in
* @brief: Self-update checker — compares local CONFIG.version against remote @version.
*/

import { CONFIG } from '../config';
import { logger } from './logger';

const URL = 'https://raw.githubusercontent.com/kiwinatra/kmax-builds/main/mod.min.user.js';

export async function checkForUpdate(): Promise<boolean | null> {
    try {
        const res = await fetch(URL, { cache: 'no-store' });
        if (!res.ok) { logger.warn(`Update check failed: HTTP ${res.status}`); return null; }
        const m = (await res.text()).match(/@version\s+([\d.]+)/);
        if (!m) { logger.warn('Could not parse @version'); return null; }
        logger.debug(`🔍 Local: ${CONFIG.version}, Remote: ${m[1]}`);
        return m[1] !== CONFIG.version;
    } catch (e) {
        logger.error('Update check error:', e);
        return null;
    }
}