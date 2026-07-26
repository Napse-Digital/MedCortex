export type RateLimitDimension = "account" | "ip" | "provider";

export type RateLimitPolicy = {
  scope: string;
  windowSeconds: number;
  limits: Partial<Record<RateLimitDimension, number>>;
};

export type RateLimitIdentifiers = Partial<
  Record<RateLimitDimension, string | null | undefined>
>;

export const RATE_LIMIT_POLICIES = {
  login: {
    scope: "auth.login",
    windowSeconds: 15 * 60,
    limits: { account: 5, ip: 20 },
  },
  recovery: {
    scope: "auth.recovery",
    windowSeconds: 60 * 60,
    limits: { account: 3, ip: 10 },
  },
  invitation: {
    scope: "auth.invitation",
    windowSeconds: 60 * 60,
    limits: { account: 20, ip: 40 },
  },
  bootstrap: {
    scope: "auth.bootstrap",
    windowSeconds: 60 * 60,
    limits: { account: 3, ip: 10 },
  },
  agent: {
    scope: "agent.operation",
    windowSeconds: 60,
    limits: { account: 60, ip: 120 },
  },
  provider: {
    scope: "provider.webhook",
    windowSeconds: 60,
    limits: { provider: 600, ip: 300 },
  },
} as const satisfies Record<string, RateLimitPolicy>;

export type RateLimitBucketResult = {
  bucketKey: string;
  requestCount: number;
};

export const RATE_LIMIT_STORE = Symbol("RATE_LIMIT_STORE");
export const RATE_LIMIT_KEY_SECRET = Symbol("RATE_LIMIT_KEY_SECRET");

export interface RateLimitStore {
  increment(
    bucketKeys: string[],
    windowStartedAt: Date,
    expiresAt: Date
  ): Promise<RateLimitBucketResult[]>;
}
