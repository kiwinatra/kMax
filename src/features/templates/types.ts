export interface Template {
    id: string;
    command: string;
    text: string;
    description?: string;
    createdAt: number;
}

export interface TemplatesSettings {
    templates: Template[];
    enabled: boolean;
}