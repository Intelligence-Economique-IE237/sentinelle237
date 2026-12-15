import { useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { FileText, Sparkles } from "lucide-react"
import { MainLayout } from "@/components/app/MainLayout"
import { RevuesDialog } from "@/components/RevuesDialog"
import { Bouton } from "@/components/v3/ui"
import { useCachedFetch } from "@/hooks/useCachedFetch"
import { getDossiers } from "@/lib/api/dossiers"
import { getMyFluxes } from "@/lib/api/feeds"
import type { Dossier, Flux } from "@/lib/api/types"
import { cn } from "@/lib/utils"

const TYPES = ["Note de synthèse", "Note de veille", "Revue de presse", "Note d’alerte", "Note de profil"]

/**
 * Cauri IA (onglet de l'app). En attendant le modèle installé sur nos serveurs,
 * la revue de presse est déjà disponible (modèle PDF + sources choisies).
 */
export default function Cauri() {
  const [params, setParams] = useSearchParams()
  const [ouvert, setOuvert] = useState<null | "generate" | "templates">(params.get("modeles") === "1" ? "templates" : null)
  const { data: feeds } = useCachedFetch<Flux[]>("feeds", getMyFluxes, 2 * 60 * 1000)
  const { data: dossiers } = useCachedFetch<Dossier[]>("dossiers", getDossiers, 2 * 60 * 1000)
  const [type, setType] = useState("Revue de presse")
  const disponible = type === "Revue de presse"
  const types = useMemo(() => TYPES, [])

  return (
    <MainLayout active={{ type: "dashboard" }} mobileEntete="aucun">
      <div className="mx-auto w-full max-w-[640px]">
        <h1 className="pt-1 ty-lt">Cauri IA</h1>
        <p className="mt-1 ty-sub text-encre2">Tes notes rédigées à partir de tes sources, avec tes propres modèles.</p>

        <p className="mt-5 ty-foot text-encre2">Type de document</p>
        <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Type de document">
          {types.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={type === t}
              onClick={() => setType(t)}
              className={cn(
                "h-9 cursor-pointer rounded-full border px-3.5 ty-sub font-medium",
                type === t ? "border-pri bg-pri text-surpri" : "border-ligne bg-fond text-encre"
              )}
            >
              {t}
            </button>
          ))}
        </div>

        {disponible ? (
          <div className="mt-6 flex flex-col gap-3">
            <p className="ty-sub text-encre2">
              Choisis un modèle PDF, puis une enquête ou des sources : la revue est mise en page et prête à télécharger.
            </p>
            <Bouton onClick={() => setOuvert("generate")}>Rédiger la revue de presse</Bouton>
          </div>
        ) : (
          <div className="mt-6 rounded-[20px] bg-peche25 p-5">
            <Sparkles className="size-6 text-encre" strokeWidth={1.8} aria-hidden />
            <p className="mt-3 ty-hl">Bientôt avec Cauri IA</p>
            <p className="mt-1 ty-sub text-encre2">
              La {type.toLowerCase()} sera rédigée par Cauri IA, un modèle installé sur nos serveurs, à partir des articles de
              la période, de la catégorie et de la zone que tu choisiras, et dans la forme de tes modèles.
            </p>
          </div>
        )}

        <h2 className="mt-8 ty-t3">Mes modèles</h2>
        <button
          type="button"
          onClick={() => setOuvert("templates")}
          className="mt-2 flex min-h-[60px] w-full cursor-pointer items-center gap-3 border-b border-ligne text-left"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-peche25">
            <FileText className="size-[18px]" strokeWidth={1.8} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block ty-hl">Gérer mes modèles</span>
            <span className="block ty-foot text-encre2">Ajoute les modèles de ton service (PDF)</span>
          </span>
        </button>
      </div>

      <RevuesDialog
        open={ouvert !== null}
        initialTab={ouvert ?? "generate"}
        onOpenChange={(o) => {
          if (!o) {
            setOuvert(null)
            if (params.has("modeles")) setParams({}, { replace: true })
          }
        }}
        dossiers={dossiers ?? []}
        feeds={feeds ?? []}
      />
    </MainLayout>
  )
}
