import { Module } from "@nestjs/common";
import { CACHE_PORT } from "./cache.port.js";
import { RedisCacheService } from "./redis-cache.service.js";

@Module({
  providers: [
    RedisCacheService,
    {
      provide: CACHE_PORT,
      useExisting: RedisCacheService,
    },
  ],
  exports: [CACHE_PORT, RedisCacheService],
})
export class CacheModule {}
