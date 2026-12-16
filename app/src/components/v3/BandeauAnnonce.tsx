import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowRight, Megaphone, X } from "lucide-react"
import { fermerAnnonce, getAnnonces, type AnnonceVisible } from "@/lib/api/annonces"
import { cn } from "@/lib/utils"

/** Annonce de l'équipe Sentinelle237, en haut de l'accueil, jusqu'à ce que l'utilisateur la ferme. */
export function BandeauAnnonce({ className }: { className?: string }) {
  const [annonces, setAnnonces] = useState<AnnonceVisible[]>([])
  const navigate = useNavigate()

  useEffect(() => {
    let annule = false
    getAnnonces()
      .then((a) => !annule && setAnnonces(a))
      .catch(() => undefined)
    return () => {
      annule = true
    }
  }, [])

  const a = annonces[0]
  if (!a) return null

  const fermer = () => {
    setAnnonces((l) => l.slice(1))
    void fermerAnnonce(a.id_annonce).catch(() => undefined)
  }
  const ouvrir = () => {
    fermer()
    if (!a.lien) return
    if (a.lien.startsWith("/")) navigate(a.lien)
    else window.open(a.lien, "_blank", "noopener,noreferrer")
  }

  return (
    <section aria-label="Annonce de l’équipe Sentinelle237" className={cn("relative flex gap-3 rounded-[18px] bg-pri p-4 pr-12 text-white", className)}>
      <Megaphone className="mt-0.5 size-5 shrink-0" strokeWidth={1.8} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="ty-hl">{a.titre}</p>
        <p className="mt-0.5 ty-sub whitespace-pre-line text-white/85">{a.message}</p>
        {a.lien && (
          <button type="button" onClick={ouvrir} className="mt-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 ty-sub font-semibold underline underline-offset-4">
            Voir <ArrowRight className="size-4" aria-hidden />
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={fermer}
        aria-label="Fermer l’annonce"
        className="absolute top-2 right-2 flex size-11 cursor-pointer items-center justify-center rounded-full hover:bg-white/15"
      >
        <X className="size-[18px]" />
      </button>
    </section>
  )
}
