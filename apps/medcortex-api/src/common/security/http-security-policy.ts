import type { RequestHandler } from "express";
import type { HelmetOptions } from "helmet";
import type { AppEnvironment } from "../../config.js";

export const HTTP_SECURITY_HEADERS = {
  contentTypeOptions: "nosniff",
  frameOptions: "DENY",
  hsts: "max-age=31536000; includeSubDomains",
  permissionsPolicy:
    "accelerometer=(), autoplay=(), camera=(), clipboard-read=(), clipboard-write=(self), display-capture=(), encrypted-media=(), fullscreen=(self), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()",
  referrerPolicy: "strict-origin-when-cross-origin",
} as const;

export const API_CONTENT_SECURITY_POLICY =
  "default-src 'none';base-uri 'none';form-action 'none';frame-ancestors 'none';object-src 'none'";

export const WEB_CONTENT_SECURITY_POLICY =
  "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' https://connect.facebook.net; script-src-attr 'none'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https://wa.cliniccortex.com.br https://wa-hml.cliniccortex.com.br https://viacep.com.br https://*.facebook.com https://*.facebook.net; frame-src https://www.google.com https://www.facebook.com https://web.facebook.com; worker-src 'self' blob:; manifest-src 'self'; upgrade-insecure-requests";

export function buildApiHelmetOptions(
  environment: AppEnvironment
): HelmetOptions {
  return {
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: "same-origin" },
    crossOriginResourcePolicy: { policy: "same-site" },
    referrerPolicy: {
      policy: HTTP_SECURITY_HEADERS.referrerPolicy,
    },
    strictTransportSecurity:
      environment === "local"
        ? false
        : {
            maxAge: 31_536_000,
            includeSubDomains: true,
            preload: false,
          },
    xContentTypeOptions: true,
    xFrameOptions: { action: "deny" },
  };
}

export const permissionsPolicyMiddleware: RequestHandler = (
  _request,
  response,
  next
) => {
  response.setHeader(
    "Permissions-Policy",
    HTTP_SECURITY_HEADERS.permissionsPolicy
  );
  next();
};
