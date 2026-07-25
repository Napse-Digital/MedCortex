import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { map, type Observable } from "rxjs";
import { SKIP_RESPONSE_ENVELOPE } from "./skip-envelope.decorator.js";

@Injectable()
export class ResponseEnvelopeInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const skipEnvelope = this.reflector.getAllAndOverride<boolean>(
      SKIP_RESPONSE_ENVELOPE,
      [context.getHandler(), context.getClass()]
    );

    if (skipEnvelope) {
      return next.handle();
    }

    return next.handle().pipe(
      map(data => ({
        ok: true,
        data,
      }))
    );
  }
}
