import { useEffect, useState } from "react"
import type React from "react"
import { Link, useNavigate } from "react-router-dom"
import { Check, LinkIcon } from "lucide-react"
import { AuthShell } from "@/components/app/AuthShell"
import { MButton, MField } from "@/components/mira/mira"
import { mButtonClasses } from "@/components/mira/mira-styles"
import { MFieldError, MPasswordInput } from "@/components/mira/forms"
import { toast } from "@/components/mira/toast-manager"
import { resetPassword } from "@/lib/api/auth"
import { ApiError } from "@/lib/api/client"
import { cn } from "@/lib/utils"
import { validatePassword } from "@/utils/validators"

/** Jeton lu une seule fois, puis retiré de l'adresse (il ne reste ni dans l'historique ni dans les liens). */
function readToken() {
  return new URLSearchParams(window.location.search).get("token")?.trim() || null
}

const RULES: { label: string; test: (p: string) => boolean }[] = [
  { label: "8 caractères minimum", test: (p) => p.length >= 8 },
  { label: "Une minuscule", test: (p) => /[a-z]/.test(p) },
  { label: "Une majuscule", test: (p) => /[A-Z]/.test(p) },
  { label: "Un chiffre", test: (p) => /[0-9]/.test(p) },
]

/** Page ouverte depuis le lien de l'e-mail : choix du nouveau mot de passe. */
export default function ResetPassword() {
  const navigate = useNavigate()
  const [token] = useState(readToken)
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [errors, setErrors] = useState<{ password?: string | null; confirm?: string | null }>({})
  const [loading, setLoading] = useState(false)
  const [linkDead, setLinkDead] = useState(!token)

  // Retire le jeton de l'adresse dès qu'il est lu
  useEffect(() => {
    if (window.location.search) navigate(window.location.pathname, { replace: true })
  }, [navigate])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!token) return
    const next = {
      password: validatePassword(password),
      confirm: confirm !== password ? "Les deux mots de passe ne correspondent pas" : null,
    }
    setErrors(next)
    if (next.password || next.confirm) return
    setLoading(true)
    try {
      await resetPassword(token, password)
      navigate("/login?reset=1", { replace: true })
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Impossible de contacter le serveur"
      // Lien invalide, expiré ou déjà utilisé : il faut en redemander un
      if (err instanceof ApiError && err.status === 400 && /token|jeton|expir/i.test(message)) setLinkDead(true)
      else toast.add({ title: "Erreur", description: message, type: "error" })
    } finally {
      setLoading(false)
    }
  }

  if (linkDead) {
    return (
      <AuthShell title="Lien plus valable" subtitle="Ce lien de réinitialisation a expiré ou a déjà servi">
        <div className="flex items-start gap-3 rounded-[12px] bg-m-surface-2 p-4">
          <LinkIcon className="mt-0.5 size-5 shrink-0 text-m-soft" />
          <p className="text-[14px] leading-[1.55] text-m-body">
            Pour ta sécurité, chaque lien n’est valable qu’une heure et ne sert qu’une fois. Demande-en un nouveau.
          </p>
        </div>
        <Link to="/mot-de-passe-oublie" className={mButtonClasses("dark", "md", "mt-6 w-full rounded-[12px]")}>
          Demander un nouveau lien
        </Link>
        <p className="mt-6 text-center text-[13px] text-m-soft">
          <Link to="/login" className="font-semibold text-m-ink hover:opacity-70">
            Retour à la connexion
          </Link>
        </p>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Nouveau mot de passe" subtitle="Choisis un mot de passe que tu n’utilises pas ailleurs">
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <MField label="Nouveau mot de passe" htmlFor="new-password">
          <MPasswordInput
            id="new-password"
            autoComplete="new-password"
            autoFocus
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setErrors((p) => ({ ...p, password: null }))
            }}
            aria-invalid={!!errors.password}
            aria-describedby="password-rules"
          />
          <MFieldError>{errors.password}</MFieldError>
        </MField>
        <ul id="password-rules" className="-mt-1 grid grid-cols-2 gap-x-3 gap-y-1.5">
          {RULES.map((rule) => {
            const ok = rule.test(password)
            return (
              <li key={rule.label} className={cn("flex items-center gap-1.5 text-[12px]", ok ? "text-m-green-text" : "text-m-soft")}>
                <span
                  className={cn(
                    "flex size-4 shrink-0 items-center justify-center rounded-full",
                    ok ? "bg-m-green-text text-white" : "bg-m-surface-3"
                  )}
                >
                  {ok && <Check className="size-2.5" strokeWidth={3} />}
                </span>
                {rule.label}
              </li>
            )
          })}
        </ul>
        <MField label="Confirme le mot de passe" htmlFor="confirm-password">
          <MPasswordInput
            id="confirm-password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value)
              setErrors((p) => ({ ...p, confirm: null }))
            }}
            aria-invalid={!!errors.confirm}
          />
          <MFieldError>{errors.confirm}</MFieldError>
        </MField>
        <MButton type="submit" disabled={loading} className="mt-2 w-full rounded-[12px]">
          {loading ? "Enregistrement…" : "Enregistrer le mot de passe"}
        </MButton>
        <p className="text-center text-[12px] leading-[1.5] text-m-soft">
          Tes autres appareils seront déconnectés par sécurité.
        </p>
      </form>
    </AuthShell>
  )
}
