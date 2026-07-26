import pino from "pino";
import { LOG_REDACTION_CENSOR } from "./redaction.js";

const PINO_REDACTION_PATHS = [
  "authorization",
  "cookie",
  "password",
  "passcode",
  "secret",
  "clientSecret",
  "token",
  "accessToken",
  "refreshToken",
  "idToken",
  "apiKey",
  "rawBody",
  "body",
  "payload",
  "content",
  "prompt",
  "email",
  "phone",
  "taxId",
  "cpf",
  "cnpj",
  "address",
  "postalCode",
  "fullName",
  "patientName",
  "cardNumber",
  "cvv",
  "cvc",
  "headers.authorization",
  "headers.cookie",
  "headers['set-cookie']",
  "req.headers.authorization",
  "req.headers.cookie",
  "req.headers['set-cookie']",
  "request.headers.authorization",
  "request.headers.cookie",
  "request.headers['set-cookie']",
  "*.password",
  "*.secret",
  "*.token",
  "*.accessToken",
  "*.refreshToken",
  "*.apiKey",
  "*.rawBody",
  "*.body",
  "*.payload",
  "*.content",
  "*.prompt",
  "*.email",
  "*.phone",
] as const;

export function createAppLogger(
  level: string,
  destination?: pino.DestinationStream
) {
  const options = {
    level,
    redact: {
      paths: [...PINO_REDACTION_PATHS],
      censor: LOG_REDACTION_CENSOR,
    },
  };

  return destination ? pino(options, destination) : pino(options);
}
