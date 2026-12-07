/*
* @author: potemk.in
* @brief: Re-export shim for legacy imports.
* @desc: All data now comes from virtual:kmod-data (CSV-driven).
*       This file exists only to keep old imports from breaking.
*/

export {
    OFFSETS,
    FONTS,
    BETA_TESTERS,
} from 'virtual:kmod-data';

export type {
    SystemFont,
    GoogleFont,
    FontOption,
    FontCategory,
} from 'virtual:kmod-data';