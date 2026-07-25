import { Module } from "@nestjs/common";
import { config } from "../../config.js";

export const CORTEXOS_API_CONFIG = "CORTEXOS_API_CONFIG";

@Module({
  providers: [
    {
      provide: CORTEXOS_API_CONFIG,
      useValue: config,
    },
  ],
  exports: [CORTEXOS_API_CONFIG],
})
export class CortexosApiConfigModule {}
