import { config } from "../../config.js";

export function buildCacheKey(args: {
  domain: string;
  entity: string;
  id: string;
  purpose: string;
  version?: number;
}) {
  const version = args.version || 1;
  return [
    "cc",
    config.appEnvironment,
    args.domain,
    args.entity,
    args.id,
    args.purpose,
    `v${version}`,
  ]
    .map(part => part.replace(/[:\s]+/g, "-"))
    .join(":");
}
