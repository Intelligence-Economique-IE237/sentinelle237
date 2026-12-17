import { useEffect, useRef, useState } from "react"
import { ArrowDown, ArrowUp, ImagePlus, Minus, MousePointerClick, Trash2, Type } from "lucide-react"
import { toast } from "@/components/mira/toast-manager"
import { MButton, MField, MIconButton, MInput, MSegmented, MTextarea } from "@/components/mira/mira"
import { apercuEmailAnnonce, envoyerImageAnnonce, type BlocAnnonce } from "@/lib/api/admin"
import { ApiError } from "@/lib/api/client"
import { blocValide, lienValide } from "@/lib/blocsAnnonce"

const LIBELLES: Record<BlocAnnonce["type"], string> = {
  texte: "Texte",
  image: "Image",
  bouton: "Bouton",
  separateur: "Séparateur",
}

/**
 * Contenu de l'e-mail d'une annonce, en blocs : texte, image, bouton, séparateur.
 * Dans l'e-mail, l'en-tête pêche reprend le titre puis les blocs jusqu'au premier bouton ;
 * les blocs suivants viennent après « Bonjour … ».
 */
export function EditeurBlocsEmail({ blocs, onChange }: { blocs: BlocAnnonce[]; onChange: (b: BlocAnnonce[]) => void }) {
  const maj = (i: number, b: BlocAnnonce) => onChange(blocs.map((x, j) => (j === i ? b : x)))
  const deplacer = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= blocs.length) return
    const copie = [...blocs]
    ;[copie[i], copie[j]] = [copie[j], copie[i]]
    onChange(copie)
  }
  const ajouter = (b: BlocAnnonce) => onChange([...blocs, b])

  return (
    <div className="flex flex-col gap-3">
      {blocs.map((b, i) => (
        <section key={i} className="rounded-[18px] border border-ligne p-4" aria-label={`Bloc ${i + 1} : ${LIBELLES[b.type]}`}>
          <div className="mb-3 flex items-center gap-2">
            <span className="ty-sub font-semibold">{LIBELLES[b.type]}</span>
            <span className="flex-1" />
            <MIconButton label="Monter" size="sm" onClick={() => deplacer(i, -1)} disabled={i === 0} className="disabled:opacity-40">
              <ArrowUp />
            </MIconButton>
            <MIconButton label="Descendre" size="sm" onClick={() => deplacer(i, 1)} disabled={i === blocs.length - 1} className="disabled:opacity-40">
              <ArrowDown />
            </MIconButton>
            <MIconButton label="Supprimer le bloc" size="sm" onClick={() => onChange(blocs.filter((_, j) => j !== i))}>
              <Trash2 />
            </MIconButton>
          </div>
          {b.type === "texte" && (
            <MTextarea
              aria-label="Texte"
              value={b.texte}
              rows={4}
              maxLength={3000}
              onChange={(e) => maj(i, { ...b, texte: e.target.value })}
              placeholder="Une ligne vide sépare deux paragraphes."
            />
          )}
          {b.type === "image" && <BlocImage bloc={b} onChange={(nb) => maj(i, nb)} />}
          {b.type === "bouton" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <MField label="Texte du bouton" htmlFor={`bl-${i}-t`}>
                <MInput id={`bl-${i}-t`} value={b.texte} maxLength={60} onChange={(e) => maj(i, { ...b, texte: e.target.value })} placeholder="Découvrir la V3" />
              </MField>
              <MField label="Lien" htmlFor={`bl-${i}-l`}>
                <MInput
                  id={`bl-${i}-l`}
                  value={b.lien}
                  onChange={(e) => maj(i, { ...b, lien: e.target.value })}
                  placeholder="/cauri ou https://…"
                  aria-invalid={!!b.lien && !lienValide(b.lien)}
                />
              </MField>
            </div>
          )}
          {b.type === "separateur" && <hr className="border-ligne" />}
        </section>
      ))}

      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 ty-sub text-encre2">Ajouter un bloc</span>
        <AjoutBloc icone={<Type />} label="Texte" onClick={() => ajouter({ type: "texte", texte: "" })} />
        <AjoutBloc icone={<ImagePlus />} label="Image" onClick={() => ajouter({ type: "image", url: "", alt: "" })} />
        <AjoutBloc icone={<MousePointerClick />} label="Bouton" onClick={() => ajouter({ type: "bouton", texte: "", lien: "" })} />
        <AjoutBloc icone={<Minus />} label="Séparateur" onClick={() => ajouter({ type: "separateur" })} />
      </div>
    </div>
  )
}

function AjoutBloc({ icone, label, onClick }: { icone: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-pri12 px-3.5 ty-sub font-semibold text-pri hover:bg-pri25 [&_svg]:size-4"
    >
      {icone}
      {label}
    </button>
  )
}

function BlocImage({ bloc, onChange }: { bloc: Extract<BlocAnnonce, { type: "image" }>; onChange: (b: Extract<BlocAnnonce, { type: "image" }>) => void }) {
  const entree = useRef<HTMLInputElement>(null)
  const [envoi, setEnvoi] = useState(false)

  async function choisir(fichier: File | undefined) {
    if (!fichier) return
    if (!["image/jpeg", "image/png", "image/webp"].includes(fichier.type)) {
      toast.add({ title: "Format refusé", description: "Choisis une image JPG, PNG ou WebP.", type: "error" })
      return
    }
    if (fichier.size > 5 * 1024 * 1024) {
      toast.add({ title: "Image trop lourde", description: "5 Mo au plus.", type: "error" })
      return
    }
    setEnvoi(true)
    try {
      const r = await envoyerImageAnnonce(fichier)
      onChange({ ...bloc, url: r.url })
    } catch (err) {
      toast.add({ title: "Envoi de l’image impossible", description: err instanceof ApiError ? err.message : "Erreur inconnue", type: "error" })
    } finally {
      setEnvoi(false)
      if (entree.current) entree.current.value = ""
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <input ref={entree} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={(e) => void choisir(e.target.files?.[0])} />
      {bloc.url ? (
        <div className="flex items-center gap-3">
          <img src={bloc.url} alt="" className="h-20 w-32 shrink-0 rounded-[12px] bg-groupe object-cover" />
          <div className="flex flex-wrap gap-2">
            <MButton variant="white" size="sm" disabled={envoi} onClick={() => entree.current?.click()}>
              {envoi ? "Envoi…" : "Remplacer"}
            </MButton>
            <MButton variant="white" size="sm" onClick={() => onChange({ ...bloc, url: "" })}>
              Retirer
            </MButton>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={envoi}
          onClick={() => entree.current?.click()}
          className="flex cursor-pointer flex-col items-center gap-1 rounded-[14px] border border-dashed border-pri50 bg-champ px-4 py-6 text-center hover:bg-pri12 disabled:cursor-wait"
        >
          <ImagePlus className="size-6 text-pri" aria-hidden />
          <span className="ty-sub font-semibold text-pri">{envoi ? "Envoi de l’image…" : "Choisir une image"}</span>
          <span className="ty-foot text-encre2">JPG, PNG ou WebP, 5 Mo au plus. Réduite à 1200 px et hébergée par Sentinelle 237.</span>
        </button>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <MField label="Description de l’image" htmlFor="bl-img-alt">
          <MInput id="bl-img-alt" value={bloc.alt} maxLength={200} onChange={(e) => onChange({ ...bloc, alt: e.target.value })} placeholder="L’équipe IE237 à Yaoundé" />
        </MField>
        <MField label="Lien au clic (facultatif)" htmlFor="bl-img-lien">
          <MInput
            id="bl-img-lien"
            value={bloc.lien ?? ""}
            onChange={(e) => onChange({ ...bloc, lien: e.target.value || null })}
            placeholder="/ ou https://…"
            aria-invalid={!!bloc.lien && !lienValide(bloc.lien)}
          />
        </MField>
      </div>
    </div>
  )
}

/** Aperçu exact de l'e-mail, rendu par l'API, en largeur téléphone ou ordinateur. */
export function ApercuEmail({ titre, message, lien, blocs }: { titre: string; message: string; lien: string | null; blocs: BlocAnnonce[] }) {
  const [vue, setVue] = useState<"telephone" | "ordinateur">("telephone")
  const [html, setHtml] = useState("")
  const [hauteur, setHauteur] = useState(800)
  const cadre = useRef<HTMLDivElement>(null)
  const [largeurCadre, setLargeurCadre] = useState(360)

  // Rendu côté API, une demi-seconde après la dernière frappe
  const cle = JSON.stringify({ titre, message, lien, blocs })
  useEffect(() => {
    let annule = false
    const t = window.setTimeout(() => {
      apercuEmailAnnonce({ titre, message, lien, blocs: blocs.filter(blocValide) })
        .then((h) => !annule && setHtml(h))
        .catch(() => undefined)
    }, 500)
    return () => {
      annule = true
      window.clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle])

  useEffect(() => {
    const el = cadre.current
    if (!el) return
    const ro = new ResizeObserver(() => setLargeurCadre(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const largeur = vue === "telephone" ? 390 : 720
  const echelle = Math.min(1, largeurCadre / largeur)

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="ty-foot text-encre2">Aperçu de l’e-mail</p>
        <MSegmented
          value={vue}
          onChange={setVue}
          items={[
            { value: "telephone", label: "Téléphone" },
            { value: "ordinateur", label: "Ordinateur" },
          ]}
          itemClassName="h-7 px-3"
        />
      </div>
      <div ref={cadre} className="overflow-hidden rounded-[18px] border border-ligne bg-groupe" style={{ height: hauteur * echelle }}>
        {html ? (
          <iframe
            key={vue}
            title="Aperçu de l’e-mail"
            srcDoc={html}
            sandbox="allow-same-origin"
            onLoad={(e) => {
              const doc = e.currentTarget.contentDocument
              if (doc) setHauteur(doc.documentElement.scrollHeight)
            }}
            className="block origin-top-left border-0"
            style={{ width: largeur, height: hauteur, transform: `scale(${echelle})` }}
          />
        ) : (
          <div className="flex h-full items-center justify-center ty-sub text-encre2">Préparation de l’aperçu…</div>
        )}
      </div>
    </div>
  )
}
