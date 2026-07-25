import { Global, Module } from "@nestjs/common";
import { PostgresDatabase } from "./postgres.database.js";

@Global()
@Module({
  providers: [PostgresDatabase],
  exports: [PostgresDatabase],
})
export class PostgresModule {}
