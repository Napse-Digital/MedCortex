import { Module } from "@nestjs/common";
import { BILLING_GATEWAY } from "../../billing/domain/billing-gateway.port.js";
import { AsaasPaymentGatewayAdapter } from "./asaas-payment-gateway.adapter.js";

@Module({
  providers: [
    AsaasPaymentGatewayAdapter,
    {
      provide: BILLING_GATEWAY,
      useExisting: AsaasPaymentGatewayAdapter,
    },
  ],
  exports: [BILLING_GATEWAY],
})
export class AsaasIntegrationModule {}
