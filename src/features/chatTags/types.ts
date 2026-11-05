export interface ChatTag {
    id: string;
    chatName: string;
    tagName: string;
    color: string;
    createdAt: number;
}

export interface ChatTagSettings {
    tags: ChatTag[];
    enabled: boolean;
}