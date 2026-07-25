export function buildRedisConnection(redisUrl: string) {
  const url = new URL(redisUrl);
  const username = decodeURIComponent(url.username || "");

  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: username || undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    tls: url.protocol === "rediss:" ? {} : undefined,
  };
}
