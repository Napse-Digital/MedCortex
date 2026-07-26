import {
  completeWhatsAppEmbeddedSignup,
  createWhatsAppEmbeddedSignupSessionByClinic,
  getWhatsAppConnectionStatusByClinic,
  WhatsAppApiError,
  type WhatsAppConnectionResponse,
} from "@/lib/whatsappApi";
import {
  assertMetaEmbeddedSignupPreflight,
  getValidatedMetaLaunchUrl,
  isMetaEmbeddedSignupCallbackPayload,
  MetaEmbeddedSignupConfigurationError,
  MetaEmbeddedSignupSdkUnavailableError,
  META_EMBEDDED_SIGNUP_MESSAGE_TYPE,
  startMetaEmbeddedSignupWithSdk,
  type MetaEmbeddedSignupCallbackPayload,
  type MetaEmbeddedSignupSession,
} from "@/lib/whatsappEmbeddedSignup";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type ClinicWhatsAppState = {
  connection: WhatsAppConnectionResponse | null;
  loading: boolean;
  error: string | null;
  isStarting: boolean;
  pollingActive: boolean;
};

function getFriendlyError(error: unknown) {
  if (error instanceof MetaEmbeddedSignupConfigurationError) {
    return error.publicMessage;
  }
  if (
    error &&
    typeof error === "object" &&
    "publicMessage" in error &&
    typeof (error as { publicMessage?: unknown }).publicMessage === "string"
  ) {
    return (error as { publicMessage: string }).publicMessage;
  }
  if (error instanceof WhatsAppApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Não foi possível comunicar com o serviço oficial do WhatsApp.";
}

function logWhatsAppError(context: string, error: unknown) {
  if (!import.meta.env.DEV) return;

  if (error instanceof WhatsAppApiError) {
    console.warn(`[WhatsApp Meta] ${context}`, {
      name: error.name,
      status: error.status,
    });
    return;
  }

  if (error instanceof MetaEmbeddedSignupConfigurationError) {
    console.warn(`[WhatsApp Meta] ${context}`, {
      name: error.name,
      configurationError: true,
    });
    return;
  }

  console.warn(`[WhatsApp Meta] ${context}`, {
    name: error instanceof Error ? error.name : "UnknownError",
  });
}

function shouldKeepPolling(connection: WhatsAppConnectionResponse | null) {
  if (!connection) return false;
  if (connection.operationalStatus === "onboarding") return true;
  return connection.verificationStatus === "pending";
}

function openPopup(url: string) {
  return window.open(
    url,
    "medcortex-meta-whatsapp",
    "width=540,height=720,menubar=no,toolbar=no,status=no,location=yes,resizable=yes,scrollbars=yes"
  );
}

function getMetaPopupInterruptedMessage(reason: "closed" | "timeout") {
  if (reason === "closed") {
    return "O onboarding oficial da Meta foi interrompido antes do callback. Se a popup mostrou 'Aplicativo inativo' ou 'This app is not accessible right now', coloque o app em Live ou adicione o usuário aos papéis do app.";
  }

  return "A Meta não concluiu o onboarding oficial dentro do tempo esperado. Se a popup ficou parada em uma tela de erro, revise se o app está ativo, se o usuário tem acesso e se o redirect URI e o config_id estão corretos.";
}

function openPendingPopup() {
  const popup = openPopup("");
  if (!popup) return null;

  try {
    popup.document.write(`<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <title>Abrindo Meta</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        background: #f5fff9;
        color: #062b1d;
        font-family: Arial, sans-serif;
      }
      main {
        max-width: 360px;
        padding: 32px;
        text-align: center;
      }
      .spinner {
        width: 36px;
        height: 36px;
        margin: 0 auto 16px;
        border-radius: 999px;
        border: 3px solid rgba(17, 140, 95, 0.2);
        border-top-color: #118c5f;
        animation: spin 0.9s linear infinite;
      }
      h1 {
        margin: 0;
        font-size: 20px;
      }
      p {
        margin: 12px 0 0;
        line-height: 1.5;
        color: #3f4944;
      }
      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }
    </style>
  </head>
  <body>
    <main>
      <div class="spinner"></div>
      <h1>Abrindo a Meta</h1>
      <p>A MedCortex está preparando o onboarding oficial do WhatsApp.</p>
    </main>
  </body>
</html>`);
    popup.document.close();
    popup.focus();
  } catch {
    // Ignore same-origin popup rendering issues and keep the reserved window.
  }

  return popup;
}

async function startMetaEmbeddedSignupWithUrlFallback(
  session: MetaEmbeddedSignupSession,
  popup?: Window | null
) {
  assertMetaEmbeddedSignupPreflight(session);

  const targetPopup = popup ?? openPopup(getValidatedMetaLaunchUrl(session));
  if (!targetPopup) {
    throw new Error(
      "O navegador bloqueou a janela da Meta. Libere pop-ups e tente novamente."
    );
  }

  if (popup) {
    targetPopup.location.replace(getValidatedMetaLaunchUrl(session));
    targetPopup.focus();
  }

  const callbackPayload = await waitForPopupCallback(
    targetPopup,
    session.state
  );
  targetPopup.close();

  return callbackPayload;
}

function waitForPopupCallback(popup: Window, expectedState: string) {
  return new Promise<MetaEmbeddedSignupCallbackPayload>((resolve, reject) => {
    const startedAt = Date.now();

    const cleanup = () => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(intervalId);
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!isMetaEmbeddedSignupCallbackPayload(event.data)) return;
      if (
        expectedState &&
        event.data.state &&
        event.data.state !== expectedState
      )
        return;

      cleanup();
      resolve(event.data);
    };

    const intervalId = window.setInterval(() => {
      if (popup.closed) {
        cleanup();
        reject(new Error(getMetaPopupInterruptedMessage("closed")));
        return;
      }

      if (Date.now() - startedAt > 5 * 60 * 1000) {
        cleanup();
        popup.close();
        reject(new Error(getMetaPopupInterruptedMessage("timeout")));
      }
    }, 400);

    window.addEventListener("message", onMessage);
  });
}

export function useClinicWhatsAppConnection(clinicId: string | null) {
  const pollingRef = useRef<number | null>(null);
  const [state, setState] = useState<ClinicWhatsAppState>({
    connection: null,
    loading: false,
    error: null,
    isStarting: false,
    pollingActive: false,
  });

  const stopPolling = useCallback(() => {
    if (pollingRef.current != null) {
      window.clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
    setState(current => ({ ...current, pollingActive: false }));
  }, []);

  const applyConnectionState = useCallback(
    (connection: WhatsAppConnectionResponse | null) => {
      setState(current => ({
        ...current,
        connection,
        error:
          connection?.operationalStatus === "action_required"
            ? connection.lastError ||
              connection.lastEvent?.message ||
              current.error
            : current.error,
      }));
    },
    []
  );

  const pollConnection =
    useCallback(async (): Promise<WhatsAppConnectionResponse | null> => {
      if (!clinicId) return null;

      const status = await getWhatsAppConnectionStatusByClinic(clinicId);
      applyConnectionState(status);
      return status;
    }, [applyConnectionState, clinicId]);

  const startPolling = useCallback(() => {
    stopPolling();
    setState(current => ({ ...current, pollingActive: true }));
    void pollConnection();
    pollingRef.current = window.setInterval(() => {
      void pollConnection().catch(() => undefined);
    }, 4_000);
  }, [pollConnection, stopPolling]);

  const loadConnection = useCallback(async () => {
    if (!clinicId) return;

    setState(current => ({ ...current, loading: true, error: null }));
    try {
      const existing = await getWhatsAppConnectionStatusByClinic(clinicId);
      setState(current => ({
        ...current,
        connection: existing,
        error: existing.lastError || null,
      }));

      if (shouldKeepPolling(existing)) {
        startPolling();
      } else {
        stopPolling();
      }
    } catch (error) {
      if (error instanceof WhatsAppApiError && error.status === 404) {
        stopPolling();
        setState(current => ({
          ...current,
          connection: null,
          error: null,
          loading: false,
        }));
        return;
      }

      stopPolling();
      setState(current => ({
        ...current,
        error: getFriendlyError(error),
      }));
    } finally {
      setState(current => ({ ...current, loading: false }));
    }
  }, [clinicId, startPolling, stopPolling]);

  useEffect(() => {
    if (!clinicId) return;
    void loadConnection();
    return () => stopPolling();
  }, [clinicId, loadConnection, stopPolling]);

  const startConnection = useCallback(
    async (clinicName?: string | null) => {
      if (!clinicId) return null;

      const pendingPopup = openPendingPopup();
      setState(current => ({
        ...current,
        isStarting: true,
        loading: true,
        error: null,
      }));

      try {
        const session = await createWhatsAppEmbeddedSignupSessionByClinic(
          clinicId,
          clinicName ?? null
        );
        setState(current => ({
          ...current,
          connection: session.connection,
        }));

        if (
          session.provider === "evolution_api" ||
          session.connection.provider === "evolution_api"
        ) {
          if (pendingPopup && !pendingPopup.closed) {
            pendingPopup.close();
          }

          const completed = await completeWhatsAppEmbeddedSignup(
            session.connection.connectionId,
            {
              state: session.state,
              metadata: {
                source: "evolution_api",
                evolution: session.evolution ?? null,
              },
            }
          );

          setState(current => ({
            ...current,
            connection: completed,
            error: completed.lastError || null,
          }));

          if (shouldKeepPolling(completed)) {
            startPolling();
          } else {
            stopPolling();
          }

          return completed;
        }

        const metaSession = session as unknown as MetaEmbeddedSignupSession;
        let callbackPayload: MetaEmbeddedSignupCallbackPayload;
        if (pendingPopup) {
          callbackPayload = await startMetaEmbeddedSignupWithUrlFallback(
            metaSession,
            pendingPopup
          );
        } else {
          try {
            callbackPayload = await startMetaEmbeddedSignupWithSdk(metaSession);
          } catch (sdkError) {
            if (!(sdkError instanceof MetaEmbeddedSignupSdkUnavailableError)) {
              throw sdkError;
            }

            if (import.meta.env.DEV) {
              console.warn(
                "[WhatsApp Meta] SDK indisponível. Tentando fallback por URL direta.",
                { name: sdkError.name }
              );
            }
            callbackPayload = await startMetaEmbeddedSignupWithUrlFallback(
              metaSession
            );
          }
        }

        if (callbackPayload.error) {
          throw new Error(
            callbackPayload.errorDescription ||
              callbackPayload.errorReason ||
              "A Meta não concluiu o onboarding oficial do WhatsApp."
          );
        }

        const authorizationCode = String(callbackPayload.code || "").trim();
        const accessToken = String(callbackPayload.accessToken || "").trim();
        if (!authorizationCode && !accessToken) {
          throw new Error(
            "A Meta não retornou authorization code nem access token do onboarding oficial. Verifique se o app está em Live para esse usuário, se o redirect URI está liberado e se o config_id pertence ao app configurado."
          );
        }

        const completed = await completeWhatsAppEmbeddedSignup(
          session.connection.connectionId,
          {
            state: callbackPayload.state || session.state,
            authorizationCode: authorizationCode || undefined,
            accessToken: accessToken || undefined,
            businessAccountId: callbackPayload.businessAccountId ?? null,
            wabaId: callbackPayload.wabaId ?? null,
            phoneNumberId: callbackPayload.phoneNumberId ?? null,
            displayPhoneNumber: callbackPayload.displayPhoneNumber ?? null,
            verifiedName: callbackPayload.verifiedName ?? null,
            grantedScopes: callbackPayload.grantedScopes ?? null,
            tokenExpiresInSeconds:
              callbackPayload.tokenExpiresInSeconds ?? null,
            metadata: {
              source: META_EMBEDDED_SIGNUP_MESSAGE_TYPE,
            },
          }
        );

        setState(current => ({
          ...current,
          connection: completed,
          error: completed.lastError || null,
        }));

        if (shouldKeepPolling(completed)) {
          startPolling();
        } else {
          stopPolling();
        }

        return completed;
      } catch (error) {
        if (pendingPopup && !pendingPopup.closed) {
          pendingPopup.close();
        }
        logWhatsAppError("Falha ao iniciar Embedded Signup.", error);
        stopPolling();
        setState(current => ({
          ...current,
          error: getFriendlyError(error),
        }));
        throw error;
      } finally {
        setState(current => ({
          ...current,
          isStarting: false,
          loading: false,
        }));
      }
    },
    [clinicId, startPolling, stopPolling]
  );

  const refreshConnection = useCallback(async () => {
    if (!clinicId) return null;
    setState(current => ({ ...current, loading: true, error: null }));
    try {
      const latest = await pollConnection();
      if (!latest) return null;
      if (shouldKeepPolling(latest)) {
        startPolling();
      } else {
        stopPolling();
      }
      return latest;
    } catch (error) {
      stopPolling();
      setState(current => ({
        ...current,
        error: getFriendlyError(error),
      }));
      throw error;
    } finally {
      setState(current => ({ ...current, loading: false }));
    }
  }, [clinicId, pollConnection, startPolling, stopPolling]);

  const derivedStatus = useMemo(() => {
    const connection = state.connection;
    if (!connection) {
      return {
        label: "Sem conexão",
        tone: "critical" as const,
      };
    }

    if (connection.operationalStatus === "active") {
      return { label: "Conectado", tone: "positive" as const };
    }
    if (connection.operationalStatus === "onboarding") {
      return { label: "Em onboarding", tone: "warning" as const };
    }
    if (connection.operationalStatus === "action_required") {
      return { label: "Exige ação", tone: "critical" as const };
    }
    if (connection.verificationStatus === "pending") {
      return { label: "Verificando", tone: "warning" as const };
    }
    return { label: "Sem conexão", tone: "critical" as const };
  }, [state.connection]);

  return {
    ...state,
    statusMeta: derivedStatus,
    startConnection,
    refreshConnection,
    reloadConnection: loadConnection,
    stopPolling,
  };
}
