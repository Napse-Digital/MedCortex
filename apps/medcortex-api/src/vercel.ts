import type { RequestHandler } from "express";
import { createHttpApp } from "./http-app.js";

let handlerPromise: Promise<RequestHandler> | null = null;

function stripApiPrefix(url: string | undefined) {
  const source = url || "/";
  const next = source.replace(/^\/api(?=\/|$)/, "");
  return next || "/";
}

async function getHandler() {
  if (!handlerPromise) {
    handlerPromise = createHttpApp().then(async ({ app }) => {
      await app.init();
      return app.getHttpAdapter().getInstance() as RequestHandler;
    });
  }

  return handlerPromise;
}

export default async function vercelHandler(req: any, res: any) {
  const handler = await getHandler();
  const originalUrl = req.url;

  req.url = stripApiPrefix(req.url);

  return handler(req, res, () => {
    req.url = originalUrl;
  });
}
