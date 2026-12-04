import { useEffect, useState } from "react"
import type React from "react"
import { Link, useLocation } from "react-router-dom"
import { MailCheck } from "lucide-react"
import { AuthShell } from "@/components/app/AuthShell"
import { MButton, MField, MInput } from "@/components/mira/mira"
import { MFieldError } from "@/components/mira/forms"
import { toast } from "@/components/mira/toast-manager"
import { requestPasswordReset } from "@/lib/api/auth"
import { ApiError } from "@/lib/api/client"
import { validateEmail } from "@/utils/validators"

/** Délai avant de pouvoir redemander un lien (l'API limite aussi à 3 demandes par 15 min). */
const RESEND_DELAY = 60

/** « Mot de passe oublié » : on envoie un lien de réinitialisation par e-mail. */
export default function ForgotPassword() {
  // Adresse déjà saisie sur l'écran de connexion (transmise sans passer par l'URL)
  const location = useLocation()
  const [mail, setMail] = useState(() => (location.state as { mail?: string } | null)?.mail ?? "")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => window.clearTimeout(t)
  }, [cooldown])

  async function send(address: string) {
    setLoading(true)
    try {
      await requestPasswordReset(address)
      setSentTo(address)
      setCooldown(RESEND_DELAY)
    } catch (err) {
      toast.add({
        title: "Envoi impossible",
        description: err instanceof ApiError ? err.message : "Impossible de contacter le serveur",
        type: "error",
      })
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const address = mail.trim()
    const fieldError = validateEmail(address)
    setError(fieldError)
    if (!fieldError) void send(address)
  }

  if (sentTo) {
    return (
      <AuthShell title="Vérifie ta boîte mail" subtitle="Le lien est en route">
        <div className="flex items-start gap-3 rounded-[12px] bg-m-surface-2 p-4">
          <MailCheck className="mt-0.5 size-5 shrink-0 text-m-green-text" />
          <p className="text-[14px] leading-[1.55] text-m-body">
            Si un compte existe pour <strong className="font-semibold text-m-ink">{sentTo}</strong>, tu vas recevoir un lien
            pour choisir un nouveau mot de passe. Il est valable <strong className="font-semibold text-m-ink">1 heure</strong>.
          </p>
        </div>
        <p className="mt-4 text-[13px] leading-[1.5] text-m-soft">
          Rien reçu après quelques minutes ? Regarde dans les courriers indésirables, puis renvoie le lien.
        </p>
        <MButton
          variant="white"
          className="mt-6 w-full rounded-[12px]"
          disabled={loading || cooldown > 0}
          onClick={() => void send(sentTo)}
        >
          {loading ? "Envoi…" : cooldown > 0 ? `Renvoyer le lien (${cooldown} s)` : "Renvoyer le lien"}
        </MButton>
        <button
          type="button"
          onClick={() => setSentTo(null)}
          className="mt-3 w-full cursor-pointer text-center text-[13px] text-m-soft hover:text-m-ink"
        >
          Utiliser une autre adresse
        </button>
        <p className="mt-6 text-center text-[13px] text-m-soft">
          <Link to="/login" className="font-semibold text-m-ink hover:opacity-70">
            Retour à la connexion
          </Link>
        </p>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Mot de passe oublié" subtitle="Indique ton e-mail, on t’envoie un lien pour en choisir un nouveau">
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <MField label="Email" htmlFor="email">
          <MInput
            id="email"
            type="email"
            autoComplete="email"
            autoFocus
            placeholder="toi@exemple.com"
            value={mail}
            onChange={(e) => {
              setMail(e.target.value)
              setError(null)
            }}
            aria-invalid={!!error}
          />
          <MFieldError>{error}</MFieldError>
        </MField>
        <MButton type="submit" disabled={loading} className="mt-2 w-full rounded-[12px]">
          {loading ? "Envoi…" : "Envoyer le lien"}
        </MButton>
        <p className="mt-6 text-center text-[13px] text-m-soft">
          Tu t’en souviens ?{" "}
          <Link to="/login" className="font-semibold text-m-ink hover:opacity-70">
            Se connecter
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}
