import { fileURLToPath } from "node:url";
import { applySqlFiles } from "./migrate.js";

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  applySqlFiles("seeds").catch(error => {
    process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
    process.exitCode = 1;
  });
}
