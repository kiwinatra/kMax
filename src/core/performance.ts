/*
* @author: potemk.in
* @brief: Performance utilities — throttle, debounce, idle scheduling.
*/

export function throttle<T extends (...args: any[]) => void>(fn: T, limit: number): T {
    let inT = false;
    let lastArgs: any[] | null = null;
    let lastThis: any = null;
    return function (this: any, ...a: any[]) {
        if (!inT) {
            fn.apply(this, a);
            inT = true;
            setTimeout(() => {
                inT = false;
                if (lastArgs) { fn.apply(lastThis, lastArgs); lastArgs = null; lastThis = null; }
            }, limit);
        } else { lastArgs = a; lastThis = this; }
    } as T;
}

export function debounce<T extends (...args: any[]) => void>(fn: T, delay: number): T {
    let t: number | null = null;
    return function (this: any, ...a: any[]) {
        if (t !== null) clearTimeout(t);
        t = window.setTimeout(() => { t = null; fn.apply(this, a); }, delay);
    } as T;
}

export function whenIdle(cb: () => void, timeout: number = 2000): void {
    if (typeof (window as any).requestIdleCallback === 'function') {
        (window as any).requestIdleCallback(() => cb(), { timeout });
    } else {
        window.setTimeout(cb, 100);
    }
}

export function isTabVisible(): boolean {
    return document.visibilityState === 'visible';
}

export function onVisibilityChange(cb: (v: boolean) => void): () => void {
    const h = (): void => cb(isTabVisible());
    document.addEventListener('visibilitychange', h);
    return () => document.removeEventListener('visibilitychange', h);
}