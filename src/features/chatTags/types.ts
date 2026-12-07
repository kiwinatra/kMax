export interface ChatTag {
    id: string;
    tagName: string;
    chatName: string;
    color: string;
    createdAt: number;
}

export interface ChatTagsState {
    enabled: boolean;
    tags: ChatTag[];
}