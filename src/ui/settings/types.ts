/*
* @author: potemk.in
* @brief: Shared types for settings UI modules.
*/

import type { FeatureSection } from '../../registry';

export interface SectionMeta {
    icon: string;
    key: string;
}

export interface FeatureItemContext {
    key: string;
    label: string;
    labelKey: string;
    descKey: string;
    section: FeatureSection;
}

export type LocaleChangeCallback = () => void;