import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import { resolveDatabaseUrl } from "../../../database-url.js";

function getSqlDirectory(kind: "migrations" | "seeds") {
  const current = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(current, "../../../../sql", kind);
}

export async function applySqlFiles(kind: "migrations" | "seeds") {
  const pool = new Pool({
    connectionString: resolveDatabaseUrl(),
    ssl:
      String(process.env.DATABASE_SSL || "").toLowerCase() === "true"
        ? { rejectUnauthorized: false }
        : undefined,
  });
  const directory = getSqlDirectory(kind);
  const files = (await readdir(directory))
    .filter(file => file.endsWith(".sql"))
    .sort();

  try {
    if (kind === "migrations") {
      await pool.query(
        "create table if not exists schema_migrations (filename text primary key, applied_at timestamptz not null default now())"
      );
    }
    for (const file of files) {
      if (kind === "migrations") {
        const alreadyApplied = await pool.query(
          "select 1 from schema_migrations where filename = $1",
          [file]
        );
        if (alreadyApplied.rowCount) continue;
      }
      const sql = await readFile(path.join(directory, file), "utf8");
      if (kind === "migrations") {
        const client = await pool.connect();
        try {
          await client.query("begin");
          await client.query(sql);
          await client.query(
            "insert into schema_migrations(filename) values ($1)",
            [file]
          );
          await client.query("commit");
        } catch (error) {
          await client.query("rollback");
          throw error;
        } finally {
          client.release();
        }
      } else {
        await pool.query(sql);
      }
      process.stdout.write(`${kind}: applied ${file}\n`);
    }
  } finally {
    await pool.end();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  applySqlFiles("migrations").catch(error => {
    process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
    process.exitCode = 1;
  });
}
