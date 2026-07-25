import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { CLINIC_OPERATIONS_PORT } from "./domain/clinic-operations.port.js";
import { ClinicOperationsController } from "./http/clinic-operations.controller.js";
import { PostgresClinicOperationsAdapter } from "./infrastructure/postgres-clinic-operations.adapter.js";

@Module({
  imports: [AuthModule],
  controllers: [ClinicOperationsController],
  providers: [
    PostgresClinicOperationsAdapter,
    { provide: CLINIC_OPERATIONS_PORT, useExisting: PostgresClinicOperationsAdapter },
  ],
  exports: [CLINIC_OPERATIONS_PORT],
})
export class ClinicOperationsModule {}
