import { confirmPasswordReset, requestPasswordReset } from "@/lib/authApi";
import { navigateToAppPath } from "@/lib/appOrigin";
import { useState } from "react";

export default function PasswordReset() {
  const [token, setToken] = useState(
    () =>
      (typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("token")) ||
      ""
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleRequest(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await requestPasswordReset(email);
      if (result.token) setToken(result.token);
      setMessage("Se a conta existir, enviaremos as instrucoes de redefinicao.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Nao foi possivel solicitar a redefinicao.");
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirm(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < 8 || password !== confirmPassword) {
      setError("Informe duas senhas iguais com pelo menos 8 caracteres.");
      return;
    }
    setLoading(true);
    try {
      await confirmPasswordReset(token, password);
      navigateToAppPath("/login");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Nao foi possivel redefinir a senha.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--cc-bg-base)] flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-[var(--cc-bg-white)] border border-[var(--cc-border)] rounded-3xl p-8">
        <h1 className="text-2xl font-['Syne'] font-800 text-[var(--cc-primary)] mb-2">
          Redefinir senha
        </h1>
        <p className="text-sm text-[var(--cc-text-muted)] mb-6">
          {token ? "Defina sua nova senha." : "Receba um link unico para criar uma nova senha."}
        </p>
        {token ? (
          <form onSubmit={handleConfirm} className="space-y-4">
            <input className="w-full px-4 py-3 rounded-xl border border-[var(--cc-border)]" type="password" autoComplete="new-password" placeholder="Nova senha" value={password} onChange={event => setPassword(event.target.value)} required />
            <input className="w-full px-4 py-3 rounded-xl border border-[var(--cc-border)]" type="password" autoComplete="new-password" placeholder="Confirmar nova senha" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required />
            <button disabled={loading} className="w-full py-3 rounded-xl cc-btn-primary font-700">{loading ? "Salvando..." : "Salvar nova senha"}</button>
          </form>
        ) : (
          <form onSubmit={handleRequest} className="space-y-4">
            <input className="w-full px-4 py-3 rounded-xl border border-[var(--cc-border)]" type="email" autoComplete="email" placeholder="seu@email.com" value={email} onChange={event => setEmail(event.target.value)} required />
            <button disabled={loading} className="w-full py-3 rounded-xl cc-btn-primary font-700">{loading ? "Enviando..." : "Enviar instrucoes"}</button>
          </form>
        )}
        {message && <p role="status" className="mt-4 text-sm text-[var(--cc-primary)]">{message}</p>}
        {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
        <button type="button" onClick={() => navigateToAppPath("/login")} className="mt-6 text-sm text-[var(--cc-primary)] hover:underline">
          Voltar ao login
        </button>
      </div>
    </div>
  );
}
