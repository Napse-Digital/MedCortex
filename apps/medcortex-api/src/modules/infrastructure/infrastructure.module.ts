import { Module } from "@nestjs/common";
import { config } from "../../config.js";
import { createAppLogger } from "../../logging/logger.js";
import { IDENTITY_ACCESS_PORT } from "../identity-access/domain/identity-access.port.js";
import { PostgresIdentityAccessAdapter } from "../identity-access/infrastructure/postgres-identity-access.adapter.js";
import { TRANSACTIONAL_EMAIL_PORT } from "../identity-access/domain/transactional-email.port.js";
import { SmtpTransactionalEmailAdapter } from "../identity-access/infrastructure/smtp-transactional-email.adapter.js";
import { BILLING_PORT } from "../billing/domain/billing.port.js";
import { PostgresBillingAdapter } from "../billing/infrastructure/postgres-billing.adapter.js";
import { MESSAGING_PORT } from "../messaging/domain/messaging.port.js";
import { PostgresMessagingAdapter } from "../messaging/infrastructure/postgres-messaging.adapter.js";

export const CORTEXOS_API_LOGGER = "CORTEXOS_API_LOGGER";

@Module({
  providers: [
    {
      provide: CORTEXOS_API_LOGGER,
      useFactory: () => createAppLogger(config.logLevel),
    },
    PostgresIdentityAccessAdapter,
    SmtpTransactionalEmailAdapter,
    {
      provide: TRANSACTIONAL_EMAIL_PORT,
      useExisting: SmtpTransactionalEmailAdapter,
    },
    {
      provide: IDENTITY_ACCESS_PORT,
      useExisting: PostgresIdentityAccessAdapter,
    },
    PostgresBillingAdapter,
    {
      provide: BILLING_PORT,
      useExisting: PostgresBillingAdapter,
    },
    PostgresMessagingAdapter,
    {
      provide: MESSAGING_PORT,
      useExisting: PostgresMessagingAdapter,
    },
  ],
  exports: [
    CORTEXOS_API_LOGGER,
    IDENTITY_ACCESS_PORT,
    TRANSACTIONAL_EMAIL_PORT,
    BILLING_PORT,
    MESSAGING_PORT,
  ],
})
export class InfrastructureModule {}
