import { Inject, Injectable } from "@nestjs/common";
import type { Request } from "express";
import { config } from "../../../config.js";
import { HttpError } from "../../../errors.js";
import {
  IDENTITY_ACCESS_PORT,
  type IdentityAccessPort,
} from "../../identity-access/domain/identity-access.port.js";
import {
  extractBearerAccessToken,
  resolveClinicAccess,
  type ResolveClinicAccessInput,
} from "../clinicAccess.js";

@Injectable()
export class AuthService {
  constructor(
    @Inject(IDENTITY_ACCESS_PORT)
    private readonly identity: IdentityAccessPort
  ) {}

  private parseCookies(request: Request) {
    return Object.fromEntries(
      String(request.headers.cookie || "")
        .split(";")
        .map(value => value.trim().split("="))
        .filter(parts => parts.length === 2)
        .map(([key, value]) => [key, decodeURIComponent(value)])
    );
  }

  getRequestSessionToken(request: Request) {
    const token = this.parseCookies(request)[config.sessionCookieName];
    if (!token) throw new HttpError(401, "Sessao nao informada.");
    return token;
  }

  authenticateRequest(request: Request) {
    return this.identity.authenticateAccessToken(this.getRequestSessionToken(request));
  }

  async assertMutationRequest(request: Request) {
    const sessionToken = this.getRequestSessionToken(request);
    const csrfToken = String(request.headers["x-csrf-token"] || "").trim();
    if (!csrfToken) throw new HttpError(403, "Token CSRF nao informado.");
    const origin = String(request.headers.origin || "").replace(/\/+$/, "");
    if (origin && config.publicAppOrigin && origin !== config.publicAppOrigin) {
      throw new HttpError(403, "Origem nao autorizada.");
    }
    await this.identity.verifyCsrf(sessionToken, csrfToken);
  }

  authenticate(authorizationHeader?: string | null) {
    return this.identity.authenticateAccessToken(
      extractBearerAccessToken(authorizationHeader)
    );
  }

  resolveClinicAccess(input: ResolveClinicAccessInput) {
    return resolveClinicAccess(this.identity, input);
  }

  resolveClinicRequestAccess(
    request: Request,
    clinicId?: string | null,
    requireManage?: boolean
  ) {
    return resolveClinicAccess(this.identity, {
      sessionToken: this.getRequestSessionToken(request),
      clinicId,
      requireManage,
    });
  }

  port() {
    return this.identity;
  }
}
