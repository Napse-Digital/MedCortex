import { Module } from "@nestjs/common";
import { GoogleCalendarIntegrationModule } from "../integrations/google-calendar/google-calendar-integration.module.js";
import { QueueModule } from "../queues/queue.module.js";

@Module({
  imports: [GoogleCalendarIntegrationModule, QueueModule],
})
export class CalendarModule {}

