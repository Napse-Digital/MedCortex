export const CACHE_PORT = Symbol("CACHE_PORT");

export type CacheSetOptions = {
  ttlSeconds?: number;
};

export interface CachePort {
  get<T = unknown>(key: string): Promise<T | null>;
  set<T = unknown>(
    key: string,
    value: T,
    ttlSeconds?: number
  ): Promise<void>;
  del(keyOrPattern: string): Promise<number>;
  remember<T>(
    key: string,
    ttlSeconds: number,
    loader: () => Promise<T>
  ): Promise<T>;
}
