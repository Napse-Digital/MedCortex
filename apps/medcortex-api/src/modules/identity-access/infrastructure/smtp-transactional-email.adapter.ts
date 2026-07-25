import { Injectable } from "@nestjs/common";
import nodemailer, { type Transporter } from "nodemailer";
import { config } from "../../../config.js";
import { HttpError } from "../../../errors.js";
import type { TransactionalEmailPort } from "../domain/transactional-email.port.js";

@Injectable()
export class SmtpTransactionalEmailAdapter implements TransactionalEmailPort {
  private readonly transporter: Transporter | null;

  constructor() {
    this.transporter = config.smtpHost
      ? nodemailer.createTransport({
          host: config.smtpHost,
          port: config.smtpPort,
          secure: config.smtpSecure,
          auth:
            config.smtpUser && config.smtpPassword
              ? { user: config.smtpUser, pass: config.smtpPassword }
              : undefined,
        })
      : null;
  }

  private async send(to: string, subject: string, path: string) {
    if (!this.transporter || !config.emailFrom) {
      if (config.appEnvironment === "local") return;
      throw new HttpError(503, "Servico de e-mail transacional nao configurado.");
    }
    const origin = config.publicAppOrigin || "http://localhost:3000";
    const link = new URL(path, origin).toString();
    await this.transporter.sendMail({
      from: config.emailFrom,
      to,
      subject,
      text: `Acesse o link para continuar: ${link}`,
    });
  }

  sendInvitation(input: { to: string; token: string; clinicId: string }) {
    const query = new URLSearchParams({
      token: input.token,
      clinicId: input.clinicId,
    });
    return this.send(
      input.to,
      "Convite para acessar a MedCortex",
      `/accept-invitation?${query.toString()}`
    );
  }

  sendPasswordReset(input: { to: string; token: string }) {
    const query = new URLSearchParams({ token: input.token });
    return this.send(
      input.to,
      "Redefinicao de senha MedCortex",
      `/password-reset?${query.toString()}`
    );
  }
}
