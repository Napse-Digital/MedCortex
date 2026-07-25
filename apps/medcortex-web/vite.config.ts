import fs from "node:fs";
import { jsxLocPlugin } from "@builder.io/vite-plugin-jsx-loc";
import tailwindcss from "@tailwindcss/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(rootDir, "../..");

function resolveDevFilePath(filePath: string) {
  const candidates = path.isAbsolute(filePath)
    ? [filePath]
    : [path.resolve(rootDir, filePath)];

  if (path.isAbsolute(filePath) && filePath.startsWith("/app/")) {
    candidates.push(path.resolve(rootDir, filePath.slice("/app/".length)));
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return "";
}

function resolveHttpsOptions(env: Record<string, string>) {
  if (String(env.VITE_DEV_HTTPS || "").trim().toLowerCase() !== "true") {
    return { https: undefined, useBasicSsl: false };
  }

  const certFile = String(env.VITE_DEV_HTTPS_CERT_FILE || "").trim();
  const keyFile = String(env.VITE_DEV_HTTPS_KEY_FILE || "").trim();

  if (certFile && keyFile) {
    const resolvedCertFile = resolveDevFilePath(certFile);
    const resolvedKeyFile = resolveDevFilePath(keyFile);

    if (resolvedCertFile && resolvedKeyFile) {
      return {
        https: {
          cert: fs.readFileSync(resolvedCertFile),
          key: fs.readFileSync(resolvedKeyFile),
        },
        useBasicSsl: false,
      };
    }

    return {
      https: true,
      useBasicSsl: true,
    };
  }

  return {
    https: true,
    useBasicSsl: true,
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, repoRoot, "");
  const usePolling =
    String(env.CHOKIDAR_USEPOLLING || process.env.CHOKIDAR_USEPOLLING)
      .trim()
      .toLowerCase() === "true";
  const watchInterval = Number(
    env.CHOKIDAR_INTERVAL || process.env.CHOKIDAR_INTERVAL || 120
  );
  const { https, useBasicSsl } = resolveHttpsOptions(env);
  const plugins = [
    react(),
    tailwindcss(),
    jsxLocPlugin(),
    ...(useBasicSsl ? [basicSsl()] : []),
  ];

  return {
    plugins,
    resolve: {
      alias: {
        "@": path.resolve(rootDir, "src"),
      },
    },
    envDir: repoRoot,
    build: {
      outDir: path.resolve(rootDir, "dist/public"),
      emptyOutDir: true,
    },
    server: {
      port: 3000,
      strictPort: false, // Will find next available port if 3000 is busy
      host: true,
      https,
      hmr: {
        clientPort: 3000,
        ...(https ? { protocol: "wss" as const } : {}),
      },
      proxy: {
        "/api/whatsapp": {
          target: env.WHATSAPP_API_PROXY_TARGET || "http://localhost:3002",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/whatsapp/, "/whatsapp"),
        },
        "/api/team": {
          target: env.TEAM_API_PROXY_TARGET || "http://localhost:3002",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/team/, "/team"),
        },
        "/api/auth": {
          target: env.TEAM_API_PROXY_TARGET || "http://localhost:3002",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/auth/, "/auth"),
        },
        "/api/clinics": {
          target: env.TEAM_API_PROXY_TARGET || "http://localhost:3002",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/clinics/, "/clinics"),
        },
      },
      allowedHosts: [
        "localhost",
        "127.0.0.1",
        ".localhost",
        "local.cliniccortex.com.br",
      ],
      fs: {
        strict: true,
        deny: ["**/.*"],
      },
      watch: {
        usePolling,
        interval: watchInterval,
        awaitWriteFinish: {
          stabilityThreshold: Math.max(75, watchInterval),
          pollInterval: Math.max(100, Math.floor(watchInterval / 2)),
        },
        ignored: [
          "**/.git/**",
          "**/.pnpm-store/**",
          "**/.corepack/**",
          "**/dist/**",
          "**/coverage/**",
          "**/docker/**",
          "**/apps/medcortex-api/**",
          "**/*.log",
        ],
      },
    },
  };
});

