import { Module } from "@nestjs/common";
import { InfrastructureModule } from "../infrastructure/infrastructure.module.js";
import { AuthService } from "./application/auth.service.js";
import { InternalAuthController } from "./http/internal-auth.controller.js";
import { AuthController } from "./http/auth.controller.js";

@Module({
  imports: [InfrastructureModule],
  controllers: [AuthController, InternalAuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
