import { useEffect, useState } from "react"
import type React from "react"
import { useNavigate } from "react-router-dom"
import { Bouton, BoutonLien, ChampMotDePasse, EcranEtape, Message, Regles } from "@/components/v3/ui"
import { REGLES_MDP, messageErreur } from "@/components/v3/erreurs"
import { resetPassword } from "@/lib/api/auth"
import { ApiError } from "@/lib/api/client"

/** Jeton lu une seule fois, puis retiré de l'adresse (il ne reste ni dans l'historique ni dans les liens). */
function lireJeton() {
  return new URLSearchParams(window.location.search).get("token")?.trim() || null
}

/** Page ouverte depuis le lien de l'e-mail : choix du nouveau mot de passe. */
export default function ResetPassword() {
  const navigate = useNavigate()
  const [jeton] = useState(lireJeton)
  const [mdp, setMdp] = useState("")
  const [confirm, setConfirm] = useState("")
  const [erreurs, setErreurs] = useState<{ mdp?: string | null; confirm?: string | null }>({})
  const [erreur, setErreur] = useState<string | null>(null)
  const [chargement, setChargement] = useState(false)
  const [lienMort, setLienMort] = useState(!jeton)

  useEffect(() => {
    if (window.location.search) navigate(window.location.pathname, { replace: true })
  }, [navigate])

  async function valider(e: React.FormEvent) {
    e.preventDefault()
    if (!jeton) return
    const next = {
      mdp: REGLES_MDP.every((r) => r.test(mdp)) ? null : "Ton mot de passe ne respecte pas encore les règles.",
      confirm: confirm !== mdp ? "Les deux mots de passe ne correspondent pas." : null,
    }
    setErreurs(next)
    if (next.mdp || next.confirm) return
    setChargement(true)
    setErreur(null)
    try {
      await resetPassword(jeton, mdp)
      navigate("/login?reset=1", { replace: true })
    } catch (err) {
      const msg = messageErreur(err)
      // Lien invalide, expiré ou déjà utilisé : il faut en redemander un
      if (err instanceof ApiError && err.status === 400 && /token|jeton|expir/i.test(msg)) setLienMort(true)
      else setErreur(msg)
    } finally {
      setChargement(false)
    }
  }

  if (lienMort) {
    return (
      <EcranEtape
        navTitre="Mot de passe"
        onRetour={() => navigate("/login")}
        titre="Ce lien n’est plus valable"
        sousTitre="Pour ta sécurité, chaque lien n’est valable qu’une heure et ne sert qu’une fois. Demande-en un nouveau."
        pied={<BoutonLien to="/mot-de-passe-oublie">Demander un nouveau lien</BoutonLien>}
      />
    )
  }

  return (
    <EcranEtape
      navTitre="Mot de passe"
      onRetour={() => navigate("/login")}
      titre="Nouveau mot de passe"
      sousTitre="Choisis un mot de passe que tu n’utilises pas ailleurs."
      onSubmit={valider}
      pied={
        <>
          <Bouton type="submit" chargement={chargement}>
            Enregistrer le mot de passe
          </Bouton>
          <p className="mt-3 text-center ty-foot text-encre2">Tes autres appareils seront déconnectés par sécurité.</p>
        </>
      }
    >
      <div>
        <ChampMotDePasse
          label="Nouveau mot de passe"
          autoComplete="new-password"
          autoFocus
          value={mdp}
          onChange={(e) => {
            setMdp(e.target.value)
            setErreurs((p) => ({ ...p, mdp: null }))
          }}
          erreur={erreurs.mdp}
        />
        <Regles regles={REGLES_MDP.map((r) => ({ ok: r.test(mdp), texte: r.texte }))} />
      </div>
      <ChampMotDePasse
        label="Confirme le mot de passe"
        autoComplete="new-password"
        value={confirm}
        onChange={(e) => {
          setConfirm(e.target.value)
          setErreurs((p) => ({ ...p, confirm: null }))
        }}
        erreur={erreurs.confirm}
      />
      {erreur && <Message>{erreur}</Message>}
    </EcranEtape>
  )
}
