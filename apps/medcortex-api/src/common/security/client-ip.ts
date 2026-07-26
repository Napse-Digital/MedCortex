import type { Request } from "express";

export function getTrustedClientIp(request: Request) {
  return String(request.ip || request.socket.remoteAddress || "unknown")
    .trim()
    .toLowerCase();
}
