import { Global, Module } from "@nestjs/common";
import { config } from "../../config.js";
import { PostgresModule } from "../persistence/postgres/postgres.module.js";
import { PostgresRateLimitStore } from "./postgres-rate-limit.store.js";
import { RateLimitService } from "./rate-limit.service.js";
import {
  RATE_LIMIT_KEY_SECRET,
  RATE_LIMIT_STORE,
} from "./rate-limit.types.js";

@Global()
@Module({
  imports: [PostgresModule],
  providers: [
    PostgresRateLimitStore,
    {
      provide: RATE_LIMIT_STORE,
      useExisting: PostgresRateLimitStore,
    },
    {
      provide: RATE_LIMIT_KEY_SECRET,
      useValue: config.rateLimitKeySecret,
    },
    RateLimitService,
  ],
  exports: [RateLimitService],
})
export class SecurityModule {}
