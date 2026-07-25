import { Module } from "@nestjs/common";
import { InfrastructureModule } from "../../modules/infrastructure/infrastructure.module.js";
import { ObservabilityService } from "./observability.service.js";

@Module({
  imports: [InfrastructureModule],
  providers: [ObservabilityService],
  exports: [ObservabilityService],
})
export class ObservabilityModule {}

