/*
* @author: potemk.in
* @brief: Replaces "Max" → "MAX" in visible text (excluding "kMax").
* @desc: Batch-aware. With batch — only characterData + text descendants of
*       added nodes. Without — full TreeWalker scan. Originals tracked in Map
*       so disable() restores them. Detached nodes pruned.
*/

import { logger } from '../../core/logger';
import { storage } from '../../core/storage';
import { ObserverBatch } from '../../core/observer';

const MAX_LEN = 10000;
const MAX_ORIG = 5000;
const PRUNE_AT = 1000;
const RE = /(?<!k)Max/g;

let isEnabled = false;
const originals = new Map<Text, string>();

function should(text: string): boolean {
    return text.length > 0 && text.length <= MAX_LEN && text.includes('Max') && !text.includes('kMax');
}

function processNode(node: Text): boolean {
    const text = node.textContent || '';
    const prev = originals.get(node);
    if (prev !== undefined && text === prev.replace(RE, 'MAX')) return false;
    if (!should(text)) {
        if (prev !== undefined) originals.delete(node);
        return false;
    }
    originals.set(node, text);
    node.textContent = text.replace(RE, 'MAX');
    return true;
}

function processElement(el: Element): number {
    let c = 0;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
        acceptNode(n) {
            const p = n.parentElement;
            if (!p) return NodeFilter.FILTER_REJECT;
            const tag = p.tagName;
            return tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT'
                ? NodeFilter.FILTER_REJECT
                : NodeFilter.FILTER_ACCEPT;
        },
    });
    let n: Text | null;
    while ((n = w.nextNode() as Text | null)) if (processNode(n)) c++;
    return c;
}

function processBatch(batch: ObserverBatch): void {
    let c = 0;
    for (const n of batch.characterDataNodes) {
        if (n.nodeType === Node.TEXT_NODE && processNode(n as Text)) c++;
    }
    for (const n of batch.addedNodes) {
        if (n.nodeType === Node.ELEMENT_NODE) c += processElement(n as Element);
        else if (n.nodeType === Node.TEXT_NODE && processNode(n as Text)) c++;
    }
    if (c > 0) logger.debug(`🔄 Replaced "Max" → "MAX" in ${c} text node(s) [batch]`);
}

function fullScan(): void {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode(n) {
            const p = n.parentElement;
            if (!p) return NodeFilter.FILTER_REJECT;
            const tag = p.tagName;
            return tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT'
                ? NodeFilter.FILTER_REJECT
                : NodeFilter.FILTER_ACCEPT;
        },
    });
    let c = 0;
    let n: Text | null;
    while ((n = w.nextNode() as Text | null)) if (processNode(n)) c++;
    if (c > 0) logger.debug(`🔄 Replaced "Max" → "MAX" in ${c} text node(s) [full scan]`);
}

function restoreAll(): void {
    if (originals.size === 0) return;
    let c = 0;
    for (const [node, original] of originals) {
        if (!document.contains(node)) continue;
        if (node.textContent !== original) { node.textContent = original; c++; }
    }
    originals.clear();
    if (c > 0) logger.debug(`🔄 Restored ${c} text node(s)`);
}

function prune(): void {
    if (originals.size < PRUNE_AT) return;
    let c = 0;
    for (const [node] of originals) if (!document.contains(node)) { originals.delete(node); c++; }
    if (originals.size > MAX_ORIG) {
        let i = 0;
        for (const k of originals.keys()) {
            if (i++ >= originals.size - MAX_ORIG) break;
            originals.delete(k);
        }
    }
    if (c > 0) logger.debug(`🧹 Pruned ${c} detached text nodes`);
}

export function apply(batch?: ObserverBatch): void {
    if (!storage.getBoolean('replaceMax')) { restoreAll(); return; }
    if (batch) { processBatch(batch); prune(); }
    else fullScan();
}

export function enable(): void {
    if (isEnabled) return;
    isEnabled = true;
    logger.info('🔄 Replace "Max" → "MAX" enabled');
    fullScan();
}

export function disable(): void {
    if (!isEnabled) return;
    isEnabled = false;
    restoreAll();
    logger.info('🔄 Replace "Max" → "MAX" disabled');
}

export function toggle(): boolean {
    const next = !storage.getBoolean('replaceMax');
    storage.setBoolean('replaceMax', next);
    next ? enable() : disable();
    return next;
}

export function isFeatureEnabled(): boolean { return isEnabled; }

if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', () => originals.clear());
}