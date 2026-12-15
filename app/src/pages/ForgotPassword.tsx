import { useEffect, useState } from "react"
import type React from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { Bouton, Champ, EcranEtape, Message } from "@/components/v3/ui"
import { MAIL_RE, messageErreur } from "@/components/v3/erreurs"
import { requestPasswordReset } from "@/lib/api/auth"

/** Délai avant de pouvoir redemander un lien (l'API limite aussi à 3 demandes par 15 min). */
const DELAI = 60

/** « Mot de passe oublié » : on envoie un lien de réinitialisation par e-mail. */
export default function ForgotPassword() {
  const location = useLocation()
  const navigate = useNavigate()
  const [mail, setMail] = useState(() => (location.state as { mail?: string } | null)?.mail ?? "")
  const [champErreur, setChampErreur] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [chargement, setChargement] = useState(false)
  const [envoyeA, setEnvoyeA] = useState<string | null>(null)
  const [attente, setAttente] = useState(0)

  useEffect(() => {
    if (attente <= 0) return
    const t = window.setTimeout(() => setAttente((c) => c - 1), 1000)
    return () => window.clearTimeout(t)
  }, [attente])

  async function envoyer(adresse: string) {
    setChargement(true)
    setErreur(null)
    try {
      await requestPasswordReset(adresse)
      setEnvoyeA(adresse)
      setAttente(DELAI)
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setChargement(false)
    }
  }

  function valider(e: React.FormEvent) {
    e.preventDefault()
    const m = mail.trim()
    if (!MAIL_RE.test(m)) {
      setChampErreur(m ? "Cette adresse n’a pas l’air valide." : "Saisis ton adresse e-mail.")
      return
    }
    void envoyer(m)
  }

  if (envoyeA) {
    return (
      <EcranEtape
        navTitre="Mot de passe oublié"
        onRetour={() => setEnvoyeA(null)}
        titre="Vérifie ta boîte mail"
        sousTitre={
          <>
            Si un compte existe pour <span className="font-medium text-encre">{envoyeA}</span>, tu vas recevoir un lien pour
            choisir un nouveau mot de passe. Il est valable 1 heure.
          </>
        }
        pied={
          <>
            <Bouton
              variante="contour"
              disabled={attente > 0}
              chargement={chargement}
              onClick={() => void envoyer(envoyeA)}
            >
              {attente > 0 ? `Renvoyer le lien dans ${attente} s` : "Renvoyer le lien"}
            </Bouton>
            <Bouton variante="texte" className="mt-3" onClick={() => navigate("/login", { state: { mail: envoyeA } })}>
              Retour à la connexion
            </Bouton>
          </>
        }
      >
        <p className="ty-sub text-encre2">Rien reçu après quelques minutes ? Regarde dans les courriers indésirables, puis renvoie le lien.</p>
        {erreur && <Message>{erreur}</Message>}
      </EcranEtape>
    )
  }

  return (
    <EcranEtape
      navTitre="Mot de passe oublié"
      onRetour={() => navigate("/login", { state: { mail: mail.trim() } })}
      titre="Retrouve ton accès"
      sousTitre="Saisis ton adresse : on t’envoie un lien pour choisir un nouveau mot de passe."
      onSubmit={valider}
      pied={
        <Bouton type="submit" chargement={chargement}>
          Envoyer le lien
        </Bouton>
      }
    >
      <Champ
        label="Adresse e-mail"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        placeholder="nom@entreprise.cm"
        value={mail}
        onChange={(e) => {
          setMail(e.target.value)
          setChampErreur(null)
        }}
        erreur={champErreur}
        autoFocus
      />
      {erreur && <Message>{erreur}</Message>}
    </EcranEtape>
  )
}
