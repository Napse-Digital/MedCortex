import {
  getConfiguredInternalServiceOrigin,
  getFrontendAppEnvironment,
  isLocalOrigin,
} from "@/lib/runtimeEnvironment";

function shouldUseConfiguredInternalOrigin(origin: string) {
  if (!origin) return false;
  if (getFrontendAppEnvironment() !== "local") return true;
  return isLocalOrigin(origin);
}

function getExplicitInternalServiceOrigin() {
  return getConfiguredInternalServiceOrigin();
}

function getInternalServiceOrigin() {
  const explicitOrigin = getExplicitInternalServiceOrigin();
  if (shouldUseConfiguredInternalOrigin(explicitOrigin)) {
    return explicitOrigin;
  }

  return "";
}

export function getInternalServiceUrl(
  service: "auth" | "clinics" | "whatsapp" | "team",
  path: string
) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const origin = getInternalServiceOrigin();

  if (origin) {
    return `${origin}/${service}${normalizedPath}`;
  }

  return `/api/${service}${normalizedPath}`;
}
