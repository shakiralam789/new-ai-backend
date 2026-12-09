export interface FetchPageOptions {
    timeoutMs?: number;
    curlTimeoutSecs?: number;
    maxBytes?: number;
    isBlocked?: (html: string) => boolean;
}
export declare function isPrivateAddress(ip: string): boolean;
export declare function assertPublicHttpUrl(rawUrl: string): Promise<URL>;
export declare function fetchPageHtml(rawUrl: string, options?: FetchPageOptions): Promise<string | null>;
