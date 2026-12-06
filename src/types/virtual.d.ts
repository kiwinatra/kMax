declare module 'virtual:kmod-data' {
    export const OFFSETS: {
        readonly classes: Readonly<Record<string, string>>;
        readonly texts: Readonly<Record<string, string>>;
        readonly storage: {
            readonly prefix: string;
            readonly keys: Readonly<Record<string, string>>;
        };
        readonly tracer: {
            readonly patterns: readonly string[];
            readonly storageKeys: readonly string[];
            readonly globalObjects: readonly string[];
        };
    };

    export const BETA_TESTERS: readonly string[];

    export interface SystemFont {
        readonly value: string;
        readonly label: string;
        readonly labelKey: string;
    }
    export interface GoogleFont extends SystemFont {
        readonly url: string;
    }
    export type FontOption = SystemFont | GoogleFont;
    export type FontCategory = 'system' | 'google';

    export const FONTS: {
        readonly system: readonly SystemFont[];
        readonly google: readonly GoogleFont[];
    };

    const _default: { OFFSETS: typeof OFFSETS; BETA_TESTERS: typeof BETA_TESTERS; FONTS: typeof FONTS };
    export default _default;
}