type DatabaseEnvironment = Record<string, string | undefined>;

function normalize(value: string | undefined) {
  return String(value || "").trim();
}

function isPostgresUrl(value: string) {
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === "postgresql:" || parsed.protocol === "postgres:") &&
      !!parsed.hostname &&
      parsed.pathname.length > 1
    );
  } catch {
    return false;
  }
}

function buildDatabaseUrl(environment: DatabaseEnvironment) {
  const database = normalize(
    environment.POSTGRES_DATABASE || environment.POSTGRES_DB
  );
  const password = normalize(environment.POSTGRES_PASSWORD);

  if (!database || !password) return "";

  const user = normalize(environment.POSTGRES_USER) || "postgres";
  const host = normalize(environment.POSTGRES_HOST) || "127.0.0.1";
  const rawPort = normalize(environment.POSTGRES_PORT) || "5432";
  const port = Number(rawPort);

  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error("POSTGRES_PORT must be a valid TCP port.");
  }

  return [
    "postgresql://",
    encodeURIComponent(user),
    ":",
    encodeURIComponent(password),
    "@",
    host,
    ":",
    String(port),
    "/",
    encodeURIComponent(database),
  ].join("");
}

export function resolveDatabaseUrl(
  environment: DatabaseEnvironment = process.env
) {
  const explicitUrl = normalize(environment.DATABASE_URL);
  const environmentName = normalize(environment.APP_ENV).toLowerCase();
  const localUrl = buildDatabaseUrl(environment);

  if (environmentName === "local" && localUrl) return localUrl;
  if (explicitUrl && isPostgresUrl(explicitUrl)) return explicitUrl;
  if (localUrl) return localUrl;

  throw new Error(
    "Configure DATABASE_URL or POSTGRES_DATABASE, POSTGRES_USER and POSTGRES_PASSWORD."
  );
}
