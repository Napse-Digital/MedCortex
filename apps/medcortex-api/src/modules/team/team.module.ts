import { Module } from "@nestjs/common";
import {
  IDENTITY_ACCESS_PORT,
  type IdentityAccessPort,
} from "../identity-access/domain/identity-access.port.js";
import { AuthModule } from "../auth/auth.module.js";
import { InfrastructureModule } from "../infrastructure/infrastructure.module.js";
import { TeamController } from "./http/team.controller.js";
import { createTeamModuleService, TeamModuleService } from "./service.js";

@Module({
  imports: [InfrastructureModule, AuthModule],
  controllers: [TeamController],
  providers: [
    {
      provide: TeamModuleService,
      useFactory: (repository: IdentityAccessPort) =>
        createTeamModuleService({ repository }),
      inject: [IDENTITY_ACCESS_PORT],
    },
  ],
})
export class TeamModule {}
