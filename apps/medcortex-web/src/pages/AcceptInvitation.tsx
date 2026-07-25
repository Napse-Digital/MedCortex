import { acceptInvitation } from "@/lib/authApi";
import { navigateToAppPath } from "@/lib/appOrigin";
import { useState } from "react";

export default function AcceptInvitation() {
  const [token] = useState(
    () =>
      (typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("token")) ||
      ""
  );
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!token) {
      setError("Convite sem token valido.");
      return;
    }
    if (password.length < 8 || password !== confirmPassword) {
      setError("Informe duas senhas iguais com pelo menos 8 caracteres.");
      return;
    }
    setLoading(true);
    try {
      await acceptInvitation(token, password);
      navigateToAppPath("/login");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Nao foi possivel aceitar o convite.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--cc-bg-base)] flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-[var(--cc-bg-white)] border border-[var(--cc-border)] rounded-3xl p-8">
        <h1 className="text-2xl font-['Syne'] font-800 text-[var(--cc-primary)] mb-2">
          Aceitar convite
        </h1>
        <p className="text-sm text-[var(--cc-text-muted)] mb-6">
          Defina sua senha para acessar a clinica.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input className="w-full px-4 py-3 rounded-xl border border-[var(--cc-border)]" type="password" autoComplete="new-password" placeholder="Nova senha" value={password} onChange={event => setPassword(event.target.value)} required />
          <input className="w-full px-4 py-3 rounded-xl border border-[var(--cc-border)]" type="password" autoComplete="new-password" placeholder="Confirmar nova senha" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required />
          <button disabled={loading || !token} className="w-full py-3 rounded-xl cc-btn-primary font-700">{loading ? "Salvando..." : "Ativar acesso"}</button>
        </form>
        {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
        <button type="button" onClick={() => navigateToAppPath("/login")} className="mt-6 text-sm text-[var(--cc-primary)] hover:underline">
          Voltar ao login
        </button>
      </div>
    </div>
  );
}
