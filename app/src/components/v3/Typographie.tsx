import { useState } from "react"
import "@fontsource/tangerine/700.css"
import "@fontsource/eb-garamond/400.css"
import "@fontsource/eb-garamond/700.css"
import "@fontsource/source-sans-3/400.css"
import "@fontsource/source-sans-3/700.css"
import { Check } from "lucide-react"
import { useAuth } from "@/context/AuthContext"
import { updateMe } from "@/lib/api/users"
import { toast } from "@/components/mira/toast-manager"
import { messageErreur } from "./erreurs"
import { cn } from "@/lib/utils"

/** Polices proposées (mêmes clés que l'API, services/modeles/polices.ts). */
const POLICES = {
  tangerine: { nom: "Tangerine", css: "'Tangerine', cursive", echelle: 1.9, titresSeulement: true },
  "eb-garamond": { nom: "EB Garamond", css: "'EB Garamond', Georgia, serif", echelle: 1.05, titresSeulement: false },
  outfit: { nom: "Outfit", css: "'Outfit Variable', 'Outfit', sans-serif", echelle: 1, titresSeulement: false },
  "source-sans-3": { nom: "Source Sans 3", css: "'Source Sans 3', 'Source Sans Pro', sans-serif", echelle: 1.05, titresSeulement: false },
} as const
type Cle = keyof typeof POLICES
const DEFAUT = { titres: "tangerine" as Cle, texte: "source-sans-3" as Cle }
const cle = (v: string | null | undefined, repli: Cle): Cle => (v && v in POLICES ? (v as Cle) : repli)

/** Choix de la typographie des revues et des notes, avec un aperçu. Enregistré dans le compte. */
export function Typographie() {
  const { user, setUser } = useAuth()
  const [titres, setTitres] = useState<Cle>(cle(user?.police_titres, DEFAUT.titres))
  const [texte, setTexte] = useState<Cle>(cle(user?.police_texte, DEFAUT.texte))
  const [enCours, setEnCours] = useState(false)

  async function choisir(type: "titres" | "texte", valeur: Cle) {
    const avant = { titres, texte }
    if (type === "titres") setTitres(valeur)
    else setTexte(valeur)
    setEnCours(true)
    try {
      const u = await updateMe(type === "titres" ? { police_titres: valeur } : { police_texte: valeur })
      setUser(u)
    } catch (err) {
      setTitres(avant.titres)
      setTexte(avant.texte)
      toast.add({ title: "Enregistrement impossible", description: messageErreur(err), type: "error" })
    } finally {
      setEnCours(false)
    }
  }

  const pt = POLICES[titres]
  const px = POLICES[texte]

  return (
    <section className="mt-8" aria-labelledby="titre-typo">
      <h2 id="titre-typo" className="ty-t3">
        Typographie
      </h2>
      <p className="mt-1 ty-sub text-encre2">Pour tes revues de presse et tes notes, en Word comme en PDF.</p>

      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <Choix
            legende="Titres"
            options={Object.keys(POLICES) as Cle[]}
            valeur={titres}
            onChange={(v) => void choisir("titres", v)}
            desactive={enCours}
            titre
          />
          <Choix
            legende="Texte"
            options={(Object.keys(POLICES) as Cle[]).filter((c) => !POLICES[c].titresSeulement)}
            valeur={texte}
            onChange={(v) => void choisir("texte", v)}
            desactive={enCours}
          />
        </div>

        <figure aria-label="Aperçu" className="rounded-[16px] border border-ligne bg-white p-6 text-[#15151c] shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
          <p style={{ fontFamily: pt.css, fontWeight: 700, fontSize: 26 * pt.echelle, lineHeight: 1.1 }}>Note de synthèse</p>
          <p className="mt-1 text-[12px] text-[#505055]" style={{ fontFamily: px.css }}>
            16 décembre 2026 · 24 articles des 7 derniers jours
          </p>
          <p className="mt-4 text-[#4b4ba4]" style={{ fontFamily: pt.css, fontWeight: 700, fontSize: 17 * pt.echelle, lineHeight: 1.1 }}>
            Faits marquants
          </p>
          <p className="mt-2 text-[14px] leading-[1.5]" style={{ fontFamily: px.css }}>
            Le Comité de politique monétaire de la BEAC maintient son taux directeur à 4,50 % [1]. Au port de Kribi, le trafic de
            conteneurs progresse de 12 % sur un an [3].
          </p>
        </figure>
      </div>
    </section>
  )
}

function Choix({
  legende,
  options,
  valeur,
  onChange,
  desactive,
  titre,
}: {
  legende: string
  options: Cle[]
  valeur: Cle
  onChange: (v: Cle) => void
  desactive: boolean
  titre?: boolean
}) {
  return (
    <fieldset>
      <legend className="mb-2 ty-foot text-encre2">{legende}</legend>
      <div role="radiogroup" aria-label={legende} className="grid grid-cols-2 gap-2">
        {options.map((c) => {
          const p = POLICES[c]
          const actif = valeur === c
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={actif}
              disabled={desactive}
              onClick={() => onChange(c)}
              className={cn(
                "relative flex min-h-16 cursor-pointer flex-col items-start justify-center rounded-[12px] border px-3.5 py-2 text-left disabled:cursor-wait",
                actif ? "border-pri bg-pri12" : "border-ligne hover:bg-groupe"
              )}
            >
              <span style={{ fontFamily: p.css, fontWeight: titre ? 700 : 400, fontSize: (titre ? 20 : 17) * (titre ? p.echelle : 1), lineHeight: 1.1 }}>
                {titre ? "Revue de presse" : "Le texte de la note"}
              </span>
              <span className="mt-0.5 ty-cap font-normal text-encre2">
                {p.nom}
                {c === (titre ? DEFAUT.titres : DEFAUT.texte) ? " · par défaut" : ""}
              </span>
              {actif && <Check className="absolute top-2 right-2 size-4 text-pri" aria-hidden />}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
