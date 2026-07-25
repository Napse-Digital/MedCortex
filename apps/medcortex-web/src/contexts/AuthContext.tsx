import {
  fetchSession,
  login,
  logout,
  signup,
  type AuthSession,
  type AuthUser,
} from "@/lib/authApi";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

interface AuthContextType {
  user: AuthUser | null;
  session: AuthSession | null;
  loading: boolean;
  signUp: (
    email: string,
    password: string,
    options?: { fullName?: string; whatsappE164?: string; termsAcceptedAt?: string }
  ) => Promise<{ error: Error | null; session: AuthSession | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);

  const setActiveSession = useCallback((next: AuthSession | null) => {
    setSession(next);
    setUser(next?.user ?? null);
  }, []);

  useEffect(() => {
    fetchSession()
      .then(setActiveSession)
      .catch(() => setActiveSession(null))
      .finally(() => setLoading(false));
  }, [setActiveSession]);

  const signUp = useCallback(
    async (
      email: string,
      password: string,
      options?: { fullName?: string; whatsappE164?: string; termsAcceptedAt?: string }
    ) => {
      try {
        if (!options?.termsAcceptedAt) {
          return {
            error: new Error("Voce precisa aceitar os Termos de Uso e a Politica de Privacidade."),
            session: null,
          };
        }
        const fullName = options.fullName?.trim() || email.split("@")[0] || "Admin";
        const next = await signup({
          email,
          password,
          fullName,
          whatsappE164: options.whatsappE164 || null,
          termsAcceptedAt: options.termsAcceptedAt,
        });
        setActiveSession(next);
        return { error: null, session: next };
      } catch (error) {
        return {
          error: error instanceof Error ? error : new Error("Nao foi possivel criar a conta."),
          session: null,
        };
      }
    },
    [setActiveSession]
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      try {
        const next = await login(email, password);
        setActiveSession(next);
        return { error: null };
      } catch (error) {
        return {
          error: error instanceof Error ? error : new Error("Nao foi possivel fazer login."),
        };
      }
    },
    [setActiveSession]
  );

  const signOut = useCallback(async () => {
    await logout().catch(() => undefined);
    setActiveSession(null);
  }, [setActiveSession]);

  const value = useMemo(
    () => ({ user, session, loading, signUp, signIn, signOut }),
    [user, session, loading, signUp, signIn, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth deve ser usado dentro de um AuthProvider");
  }
  return context;
}
