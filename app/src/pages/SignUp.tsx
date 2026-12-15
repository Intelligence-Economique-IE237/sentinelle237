import { useEffect, useMemo, useRef, useState } from "react"
import type React from "react"
import { Link, useNavigate } from "react-router-dom"
import { Check } from "lucide-react"
import {
  Bouton,
  CadreCompte,
  Champ,
  ChampCode,
  ChampMotDePasse,
  EcranEtape,
  Message,
  Regles,
  Selecteur,
} from "@/components/v3/ui"
import { MAIL_RE, REGLES_MDP, messageErreur } from "@/components/v3/erreurs"
import { envoyerCodeInscription, terminerInscription, verifierCodeInscription } from "@/lib/api/auth"
import { useAuth } from "@/context/AuthContext"
import { PAYS, REGIONS } from "@/lib/zones"

type Etape = "mail" | "code" | "compte" | "zone" | "pret"
const AUTRE = "Autre ville"

/**
 * Inscription en 4 étapes : e-mail → code à 6 chiffres → nom et mot de passe → zone de veille.
 * Le compte n'est créé qu'à la fin, avec une adresse déjà vérifiée.
 */
export default function SignUp() {
  const navigate = useNavigate()
  const { setUser } = useAuth()
  const [etape, setEtape] = useState<Etape>("mail")
  const [erreur, setErreur] = useState<string | null>(null)
  const [chargement, setChargement] = useState(false)

  // Étape 1-2
  const [mail, setMail] = useState("")
  const [mailErreur, setMailErreur] = useState<string | null>(null)
  const [code, setCode] = useState("")
  const [attente, setAttente] = useState(0)
  const [jeton, setJeton] = useState<string | null>(null)

  // Étape 3
  const [nom, setNom] = useState("")
  const [mdp, setMdp] = useState("")
  const [erreurs3, setErreurs3] = useState<{ nom?: string | null; mdp?: string | null }>({})

  // Étape 4
  const [pays, setPays] = useState("Cameroun")
  const [region, setRegion] = useState("")
  const [ville, setVille] = useState("")
  const [villeLibre, setVilleLibre] = useState("")
  const [erreurs4, setErreurs4] = useState<{ ville?: string | null }>({})

  const codePays = useMemo(() => PAYS.find((p) => p.nom === pays)?.code ?? null, [pays])
  const regions = codePays ? REGIONS[codePays] : undefined
  const villes = regions && region ? [...regions[region], AUTRE] : []

  useEffect(() => {
    if (attente <= 0) return
    const t = window.setTimeout(() => setAttente((a) => a - 1), 1000)
    return () => window.clearTimeout(t)
  }, [attente])

  async function envoyer(adresse: string) {
    setChargement(true)
    setErreur(null)
    try {
      const delai = await envoyerCodeInscription(adresse)
      setAttente(delai)
      setCode("")
      setEtape("code")
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setChargement(false)
    }
  }

  function validerMail(e: React.FormEvent) {
    e.preventDefault()
    const m = mail.trim().toLowerCase()
    if (!MAIL_RE.test(m)) {
      setMailErreur(m ? "Cette adresse n’a pas l’air valide." : "Saisis ton adresse e-mail.")
      return
    }
    setMail(m)
    void envoyer(m)
  }

  const verifEnCours = useRef(false)
  async function verifier(valeur = code) {
    if (valeur.length !== 6 || verifEnCours.current) return
    verifEnCours.current = true
    setChargement(true)
    setErreur(null)
    try {
      setJeton(await verifierCodeInscription(mail, valeur))
      setEtape("compte")
    } catch (err) {
      setErreur(messageErreur(err))
      setCode("")
    } finally {
      verifEnCours.current = false
      setChargement(false)
    }
  }

  function validerCompte(e: React.FormEvent) {
    e.preventDefault()
    const n = nom.trim()
    const next = {
      nom: n.length < 3 ? "Ton nom doit contenir au moins 3 caractères." : null,
      mdp: REGLES_MDP.every((r) => r.test(mdp)) ? null : "Ton mot de passe ne respecte pas encore les règles.",
    }
    setErreurs3(next)
    if (next.nom || next.mdp) return
    setNom(n)
    setErreur(null)
    setEtape("zone")
  }

  async function creer(e: React.FormEvent) {
    e.preventDefault()
    const v = ville === AUTRE || !regions ? villeLibre.trim() : ville
    if (!v) {
      setErreurs4({ ville: "Indique ta ville." })
      return
    }
    if (!jeton) {
      setEtape("mail")
      return
    }
    setChargement(true)
    setErreur(null)
    try {
      const user = await terminerInscription({
        signupToken: jeton,
        pseudo: nom,
        password: mdp,
        pays,
        region: region || undefined,
        ville: v,
      })
      setUser(user)
      setEtape("pret")
    } catch (err) {
      const msg = messageErreur(err)
      // Nom déjà pris : retour à l'étape du nom
      if (/nom est déjà utilisé/i.test(msg)) {
        setEtape("compte")
        setErreurs3({ nom: msg })
      } else setErreur(msg)
    } finally {
      setChargement(false)
    }
  }

  /* ------------------------------------------------------------------ */

  if (etape === "pret") {
    const prenom = nom.split(/\s+/)[0]
    return (
      <CadreCompte>
        <div className="mx-auto flex min-h-svh w-full max-w-[440px] flex-col px-5 pt-[max(12px,env(safe-area-inset-top))] pb-[max(34px,env(safe-area-inset-bottom))] lg:min-h-0 lg:py-16">
          <h1 className="mt-24 ty-lt" tabIndex={-1} ref={(el) => el?.focus()}>
            C’est prêt, {prenom} !
          </h1>
          <p className="mt-2 max-w-[300px] ty-sub text-encre2">
            Ton compte est créé. Choisissons maintenant les sources que tu veux surveiller.
          </p>
          <div aria-hidden className="relative mt-10 h-[360px] overflow-hidden lg:hidden">
            <span className="absolute top-0 -right-16 size-[220px] rounded-full bg-peche" />
            <span className="absolute top-28 left-0 size-[152px] rounded-full bg-sarc" />
            <span className="absolute top-48 left-32 flex size-32 items-center justify-center rounded-full bg-pri">
              <span className="flex size-16 items-center justify-center rounded-full bg-surpri">
                <Check className="size-[30px] text-pri" strokeWidth={2.4} />
              </span>
            </span>
          </div>
          <div className="flex-1" />
          <Bouton onClick={() => navigate("/", { replace: true })}>Choisir mes sources</Bouton>
        </div>
      </CadreCompte>
    )
  }

  if (etape === "zone") {
    return (
      <EcranEtape
        navTitre="Inscription"
        navSousTitre="Étape 4 sur 4"
        onRetour={() => setEtape("compte")}
        titre="Où fais-tu ta veille ?"
        sousTitre="Pour te proposer la presse de ta ville, de ta région et de ton pays."
        onSubmit={creer}
        pied={
          <Bouton type="submit" chargement={chargement}>
            Créer mon compte
          </Bouton>
        }
      >
        <Selecteur
          label="Pays"
          options={PAYS.map((p) => p.nom)}
          value={pays}
          onChange={(v) => {
            setPays(v)
            setRegion("")
            setVille("")
          }}
        />
        {regions ? (
          <>
            <Selecteur
              label="Région"
              options={Object.keys(regions)}
              value={region}
              placeholder="Choisis ta région"
              onChange={(v) => {
                setRegion(v)
                setVille("")
              }}
            />
            {region && (
              <Selecteur
                label="Ville"
                options={villes}
                value={ville}
                placeholder="Choisis ta ville"
                onChange={(v) => {
                  setVille(v)
                  setErreurs4({})
                }}
                erreur={ville !== AUTRE ? erreurs4.ville : null}
              />
            )}
            {ville === AUTRE && (
              <Champ
                label="Nom de ta ville"
                value={villeLibre}
                onChange={(e) => {
                  setVilleLibre(e.target.value)
                  setErreurs4({})
                }}
                erreur={erreurs4.ville}
                autoComplete="address-level2"
              />
            )}
            {!region && erreurs4.ville && <Message>Choisis ta région, puis ta ville.</Message>}
          </>
        ) : (
          <>
            <Champ label="Région (facultatif)" value={region} onChange={(e) => setRegion(e.target.value)} autoComplete="address-level1" />
            <Champ
              label="Ville"
              value={villeLibre}
              onChange={(e) => {
                setVilleLibre(e.target.value)
                setErreurs4({})
              }}
              erreur={erreurs4.ville}
              autoComplete="address-level2"
            />
          </>
        )}
        {erreur && <Message>{erreur}</Message>}
      </EcranEtape>
    )
  }

  if (etape === "compte") {
    return (
      <EcranEtape
        navTitre="Inscription"
        navSousTitre="Étape 3 sur 4"
        onRetour={() => {
          setJeton(null)
          setEtape("mail")
        }}
        titre="Ton nom et ton mot de passe"
        sousTitre="Ton nom est celui que tes collègues verront."
        onSubmit={validerCompte}
        pied={<Bouton type="submit">Continuer</Bouton>}
      >
        <input type="email" name="email" autoComplete="username" value={mail} readOnly hidden />
        <Champ
          label="Nom affiché"
          value={nom}
          onChange={(e) => {
            setNom(e.target.value)
            setErreurs3((p) => ({ ...p, nom: null }))
          }}
          autoComplete="name"
          erreur={erreurs3.nom}
          autoFocus
        />
        <div>
          <ChampMotDePasse
            value={mdp}
            onChange={(e) => {
              setMdp(e.target.value)
              setErreurs3((p) => ({ ...p, mdp: null }))
            }}
            autoComplete="new-password"
            erreur={erreurs3.mdp}
          />
          <Regles regles={REGLES_MDP.map((r) => ({ ok: r.test(mdp), texte: r.texte }))} />
        </div>
      </EcranEtape>
    )
  }

  if (etape === "code") {
    return (
      <EcranEtape
        navTitre="Inscription"
        navSousTitre="Étape 2 sur 4"
        onRetour={() => {
          setErreur(null)
          setEtape("mail")
        }}
        titre="Confirme ton e-mail"
        sousTitre={
          <>
            Saisis le code envoyé à <span className="font-medium text-encre">{mail}</span>. Il reste valable 15 minutes.
          </>
        }
        onSubmit={(e) => {
          e.preventDefault()
          void verifier()
        }}
        pied={
          <>
            <Bouton type="submit" disabled={code.length !== 6} chargement={chargement}>
              Vérifier
            </Bouton>
            <p className="mt-3 text-center ty-foot text-encre2">Rien reçu ? Regarde dans les courriers indésirables.</p>
          </>
        }
      >
        <ChampCode
          id="code"
          value={code}
          onChange={(v) => {
            setCode(v)
            setErreur(null)
            if (v.length === 6) void verifier(v)
          }}
          autoFocus
          erreur={Boolean(erreur)}
        />
        {attente > 0 ? (
          <p className="mt-2 text-center ty-sub text-encre3" aria-live="polite">
            Renvoyer le code dans {Math.floor(attente / 60)}:{String(attente % 60).padStart(2, "0")}
          </p>
        ) : (
          <Bouton variante="texte" className="mt-0" onClick={() => void envoyer(mail)} disabled={chargement}>
            Renvoyer le code
          </Bouton>
        )}
        {erreur && <Message>{erreur}</Message>}
      </EcranEtape>
    )
  }

  return (
    <EcranEtape
      navTitre="Inscription"
      navSousTitre="Étape 1 sur 4"
      onRetour={() => navigate(window.matchMedia("(min-width: 1024px)").matches ? "/login" : "/bienvenue")}
      titre="Ton adresse e-mail"
      sousTitre="On t’envoie un code à 6 chiffres pour vérifier qu’elle est bien à toi."
      onSubmit={validerMail}
      pied={
        <>
          <Bouton type="submit" chargement={chargement}>
            Recevoir le code
          </Bouton>
          <p className="mt-3 text-center ty-sub text-encre2">
            Déjà un compte ?{" "}
            <Link to="/login" state={{ mail }} className="inline-flex min-h-11 items-center font-semibold text-pri">
              Se connecter
            </Link>
          </p>
        </>
      }
    >
      <Champ
        id="email"
        label="Adresse e-mail"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        placeholder="nom@entreprise.cm"
        value={mail}
        onChange={(e) => {
          setMail(e.target.value)
          setMailErreur(null)
        }}
        erreur={mailErreur}
        autoFocus
      />
      {erreur && <Message>{erreur}</Message>}
    </EcranEtape>
  )
}
