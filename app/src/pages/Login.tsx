import { useEffect, useRef, useState } from "react"
import type React from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { Bouton, Champ, ChampCode, ChampMotDePasse, EcranEtape, Message } from "@/components/v3/ui"
import { MAIL_RE, messageErreur } from "@/components/v3/erreurs"
import { loginUser, verifyTotpLogin } from "@/lib/api/auth"
import { getMe } from "@/lib/api/users"
import { useAuth } from "@/context/AuthContext"

type Etape = "mail" | "mdp" | "totp"
type Info = { type: "succes" | "erreur"; texte: string }

// Retour de vérification d'e-mail (anciens liens) ou de réinitialisation (?reset=1)
function lireInfo(): Info | null {
  const params = new URLSearchParams(window.location.search)
  if (params.get("reset") === "1") return { type: "succes", texte: "Ton mot de passe a été modifié. Connecte-toi avec le nouveau." }
  const verified = params.get("verified")
  if (verified === "1") return { type: "succes", texte: "Ton compte est activé, tu peux te connecter." }
  if (verified === "0") {
    const erreur = params.get("erreur")
    return { type: "erreur", texte: erreur ? decodeURIComponent(erreur) : "Le lien est invalide ou a expiré." }
  }
  return null
}

/** Connexion en deux temps (e-mail, puis mot de passe), et code de double authentification si elle est activée. */
export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { setUser } = useAuth()
  const [etape, setEtape] = useState<Etape>("mail")
  const [mail, setMail] = useState(() => (location.state as { mail?: string } | null)?.mail ?? "")
  const [mdp, setMdp] = useState("")
  const [erreur, setErreur] = useState<string | null>(null)
  const [champErreur, setChampErreur] = useState<string | null>(null)
  const [chargement, setChargement] = useState(false)
  const [info] = useState(lireInfo)

  const [tempToken, setTempToken] = useState<string | null>(null)
  const [code, setCode] = useState("")
  const [secours, setSecours] = useState(false)
  const mdpRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.has("verified") || params.has("reset")) window.history.replaceState({}, "", window.location.pathname)
  }, [])

  useEffect(() => {
    if (etape === "mdp") mdpRef.current?.focus()
  }, [etape])

  async function entrer() {
    const me = await getMe()
    setUser(me)
    navigate(me.role === "admin" ? "/admin" : "/", { replace: true })
  }

  function validerMail(e: React.FormEvent) {
    e.preventDefault()
    const m = mail.trim()
    if (!MAIL_RE.test(m)) {
      setChampErreur(m ? "Cette adresse n’a pas l’air valide." : "Saisis ton adresse e-mail.")
      return
    }
    setMail(m)
    setChampErreur(null)
    setErreur(null)
    setEtape("mdp")
  }

  async function validerMdp(e: React.FormEvent) {
    e.preventDefault()
    if (!mdp) {
      setChampErreur("Saisis ton mot de passe.")
      return
    }
    setChargement(true)
    setErreur(null)
    try {
      const r = await loginUser(mail, mdp)
      if (r.requiresTotp) {
        setTempToken(r.tempToken)
        setEtape("totp")
      } else await entrer()
    } catch (err) {
      const msg = messageErreur(err)
      setErreur(/identifiants invalides/i.test(msg) ? "Adresse e-mail ou mot de passe incorrect." : msg)
    } finally {
      setChargement(false)
    }
  }

  const codePret = secours ? code.trim().length >= 9 : code.length === 6

  async function validerCode(e: React.FormEvent) {
    e.preventDefault()
    if (!tempToken || !codePret) return
    setChargement(true)
    setErreur(null)
    try {
      await verifyTotpLogin(tempToken, code.trim())
      await entrer()
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setChargement(false)
    }
  }

  if (etape === "totp") {
    return (
      <EcranEtape
        navTitre="Connexion"
        navSousTitre="Double authentification"
        onRetour={() => {
          setEtape("mdp")
          setCode("")
          setSecours(false)
          setErreur(null)
        }}
        titre="Ton code de sécurité"
        sousTitre={
          secours
            ? "Saisis l’un de tes codes de récupération (format XXXX-XXXX)."
            : "Ouvre ton application d’authentification et saisis le code à 6 chiffres."
        }
        onSubmit={validerCode}
        pied={
          <>
            <Bouton type="submit" disabled={!codePret} chargement={chargement}>
              Valider
            </Bouton>
            <Bouton
              variante="texte"
              className="mt-3"
              onClick={() => {
                setSecours((v) => !v)
                setCode("")
                setErreur(null)
              }}
            >
              {secours ? "Utiliser mon application" : "Je n’ai plus accès à mon application"}
            </Bouton>
          </>
        }
      >
        {secours ? (
          <Champ
            label="Code de récupération"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="A1B2-C3D4"
            autoComplete="off"
            autoFocus
          />
        ) : (
          <ChampCode value={code} onChange={setCode} autoFocus erreur={Boolean(erreur)} />
        )}
        {erreur && <Message>{erreur}</Message>}
      </EcranEtape>
    )
  }

  if (etape === "mdp") {
    return (
      <EcranEtape
        navTitre="Connexion"
        navSousTitre="Étape 2 sur 2"
        onRetour={() => {
          setEtape("mail")
          setMdp("")
          setErreur(null)
          setChampErreur(null)
        }}
        titre="Ton mot de passe"
        sousTitre={
          <>
            Connexion avec <span className="font-medium text-encre">{mail}</span>
          </>
        }
        onSubmit={validerMdp}
        pied={
          <>
            <Bouton type="submit" chargement={chargement}>
              Se connecter
            </Bouton>
            <p className="mt-3 text-center ty-foot text-encre2">
              Avec la double authentification, on te demandera ensuite ton code.
            </p>
          </>
        }
      >
        {/* Champ caché : les gestionnaires de mots de passe associent l'adresse au mot de passe */}
        <input type="email" name="email" autoComplete="username" value={mail} readOnly hidden />
        <div>
          <ChampMotDePasse
            id="password"
            ref={mdpRef}
            value={mdp}
            onChange={(e) => {
              setMdp(e.target.value)
              setChampErreur(null)
            }}
            autoComplete="current-password"
            erreur={champErreur}
          />
          <Link
            to="/mot-de-passe-oublie"
            state={{ mail }}
            className="mt-1 inline-flex min-h-11 items-center ty-sub font-medium text-pri"
          >
            Mot de passe oublié ?
          </Link>
        </div>
        {erreur && <Message>{erreur}</Message>}
      </EcranEtape>
    )
  }

  return (
    <EcranEtape
      navTitre="Connexion"
      navSousTitre="Étape 1 sur 2"
      onRetour={window.matchMedia("(min-width: 1024px)").matches ? undefined : () => navigate("/bienvenue")}
      titre="Ton adresse e-mail"
      sousTitre="Celle que tu as utilisée pour créer ton compte."
      onSubmit={validerMail}
      pied={
        <>
          <Bouton type="submit">Continuer</Bouton>
          <p className="mt-3 text-center ty-sub text-encre2">
            Pas encore de compte ?{" "}
            <Link to="/signup" className="inline-flex min-h-11 items-center font-semibold text-pri">
              Créer un compte
            </Link>
          </p>
        </>
      }
    >
      {info && <Message type={info.type}>{info.texte}</Message>}
      <Champ
        id="email"
        label="Adresse e-mail"
        type="email"
        inputMode="email"
        autoComplete="username"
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
    </EcranEtape>
  )
}
