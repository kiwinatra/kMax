/*
* @author: potemk.in
* @brief: Performance utilities — throttle, debounce, idle scheduling.
* @desc: Fully typed, context-preserving, with cancellation support and SSR safety.
*/

export interface Cancelable {
    cancel(): void;
}

export function throttle<T extends (...args: any[]) => any>(
    fn: T,
    limit: number
): T & Cancelable {
    let inThrottle = false;
    let lastArgs: Parameters<T> | null = null;
    let lastThis: ThisParameterType<T> | null = null;
    let timeoutId: number | null = null;

    const throttled = function (this: ThisParameterType<T>, ...args: Parameters<T>): ReturnType<T> | undefined {
        if (!inThrottle) {
            const result = fn.apply(this, args);
            inThrottle = true;
            
            timeoutId = window.setTimeout(() => {
                inThrottle = false;
                timeoutId = null;
                if (lastArgs) {
                    throttled.apply(lastThis, lastArgs);
                    lastArgs = null;
                    lastThis = null;
                }
            }, limit);
            
            return result;
        } 
        
        lastArgs = args;
        lastThis = this;
        return undefined;
    } as T & Cancelable;

    throttled.cancel = () => {
        if (timeoutId !== null) {
            clearTimeout(timeoutId);
            timeoutId = null;
        }
        inThrottle = false;
        lastArgs = null;
        lastThis = null;
    };

    return throttled;
}

export function debounce<T extends (...args: any[]) => any>(
    fn: T,
    delay: number
): T & Cancelable {
    let timeoutId: number | null = null;

    const debounced = function (this: ThisParameterType<T>, ...args: Parameters<T>): ReturnType<T> | undefined {
        if (timeoutId !== null) {
            clearTimeout(timeoutId);
        }
        
        timeoutId = window.setTimeout(() => {
            timeoutId = null;
            fn.apply(this, args);
        }, delay);
        
        return undefined;
    } as T & Cancelable;

    debounced.cancel = () => {
        if (timeoutId !== null) {
            clearTimeout(timeoutId);
            timeoutId = null;
        }
    };

    return debounced;
}

export function whenIdle(cb: () => void, timeout: number = 2000): void {
    if (typeof window === 'undefined') return;
    
    if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(() => cb(), { timeout });
    } else {
        window.setTimeout(cb, 100);
    }
}

export function isTabVisible(): boolean {
    if (typeof document === 'undefined') return true;
    return document.visibilityState === 'visible';
}

export function onVisibilityChange(cb: (visible: boolean) => void): () => void {
    if (typeof document === 'undefined') return () => {};
    
    const handler = (): void => cb(isTabVisible());
    document.addEventListener('visibilitychange', handler);
    
    return () => document.removeEventListener('visibilitychange', handler);
}