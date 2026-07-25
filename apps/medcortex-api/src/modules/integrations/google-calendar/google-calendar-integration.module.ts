import { Module } from "@nestjs/common";
import { CALENDAR_PROVIDER } from "./calendar-provider.port.js";
import { GoogleCalendarAdapter } from "./google-calendar.adapter.js";

@Module({
  providers: [
    GoogleCalendarAdapter,
    {
      provide: CALENDAR_PROVIDER,
      useExisting: GoogleCalendarAdapter,
    },
  ],
  exports: [CALENDAR_PROVIDER],
})
export class GoogleCalendarIntegrationModule {}

