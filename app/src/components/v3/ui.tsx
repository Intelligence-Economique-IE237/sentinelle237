/**
 * Sentinelle237 V3 — briques d'interface communes.
 * Règles : boutons et champs de 50 px, cibles tactiles de 44 px minimum, marges de 20 px,
 * grille de 4 px, typographie ty-* (hiérarchie iOS). Pas de carte dans une carte,
 * pas de dégradé, pas de lueur.
 */
import { useId, useState } from "react"
import type React from "react"
import { Link, type LinkProps } from "react-router-dom"
import { ArrowLeft, Check, ChevronDown, Eye, EyeOff } from "lucide-react"
import { cn } from "@/lib/utils"

/* ------------------------------------------------------------------ */
/* Boutons                                                             */
/* ------------------------------------------------------------------ */

type Variante = "principal" | "contour" | "doux" | "texte" | "inverse" | "inverse-contour"

const VARIANTES: Record<Variante, string> = {
  principal: "bg-pri text-surpri hover:bg-pri75 disabled:bg-pri50 disabled:text-white",
  contour: "border-[1.5px] border-ligne text-encre hover:bg-champ",
  doux: "bg-pri12 text-pri hover:bg-pri25",
  texte: "text-pri hover:bg-pri12",
  // Sur fond sombre (écran de bienvenue)
  inverse: "bg-white text-[#15151c] hover:bg-white/90",
  "inverse-contour": "border-[1.5px] border-white text-white hover:bg-white/10",
}

const BASE_BOUTON =
  "inline-flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 ty-hl transition-colors disabled:cursor-not-allowed"

export function Bouton({
  variante = "principal",
  className,
  chargement,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; chargement?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || chargement}
      aria-busy={chargement || undefined}
      className={cn(BASE_BOUTON, VARIANTES[variante], className)}
    >
      {chargement && <Spinner />}
      {children}
    </button>
  )
}

export function BoutonLien({ variante = "principal", className, ...props }: LinkProps & { variante?: Variante }) {
  return <Link {...props} className={cn(BASE_BOUTON, VARIANTES[variante], className)} />
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("size-4 animate-spin rounded-full border-2 border-current border-r-transparent", className)}
    />
  )
}

/** Bouton rond de 44 px (retour, fermer…). */
export function BoutonRond({ className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-champ text-encre transition-colors hover:bg-ligne",
        className
      )}
    />
  )
}

/* ------------------------------------------------------------------ */
/* Barre de navigation (titre centré, retour rond à gauche)            */
/* ------------------------------------------------------------------ */

export function BarreNav({
  titre,
  sousTitre,
  onRetour,
  droite,
  className,
}: {
  titre?: string
  sousTitre?: string
  onRetour?: () => void
  droite?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("relative flex h-11 items-center", className)}>
      {onRetour && (
        <BoutonRond onClick={onRetour} aria-label="Retour">
          <ArrowLeft className="size-[18px]" strokeWidth={2} />
        </BoutonRond>
      )}
      {titre && (
        <div className="pointer-events-none absolute inset-x-14 text-center">
          <p className="truncate ty-hl">{titre}</p>
          {sousTitre && <p className="truncate ty-cap font-normal text-encre2">{sousTitre}</p>}
        </div>
      )}
      <div className="ml-auto">{droite}</div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Écran en étapes (connexion, inscription)                            */
/* ------------------------------------------------------------------ */

export function EcranEtape({
  navTitre,
  navSousTitre,
  onRetour,
  titre,
  sousTitre,
  children,
  pied,
  onSubmit,
}: {
  navTitre?: string
  navSousTitre?: string
  onRetour?: () => void
  titre: string
  sousTitre?: React.ReactNode
  children?: React.ReactNode
  pied?: React.ReactNode
  onSubmit?: (e: React.FormEvent) => void
}) {
  const Corps = onSubmit ? "form" : "div"
  return (
    <CadreCompte>
      <Corps
        onSubmit={onSubmit}
        noValidate={onSubmit ? true : undefined}
        className="mx-auto flex min-h-svh w-full max-w-[440px] flex-col px-5 pt-[max(12px,env(safe-area-inset-top))] pb-[max(34px,env(safe-area-inset-bottom))] lg:min-h-0 lg:py-16"
      >
        <BarreNav titre={navTitre} sousTitre={navSousTitre} onRetour={onRetour} className="mt-2" />
        <h1 className="mt-6 ty-lt text-balance">{titre}</h1>
        {sousTitre && <p className="mt-2 ty-sub text-encre2">{sousTitre}</p>}
        <div className="mt-8 flex flex-col gap-4">{children}</div>
        <div className="min-h-8 flex-1 lg:hidden" />
        <div className="lg:mt-10">{pied}</div>
      </Corps>
    </CadreCompte>
  )
}

/**
 * Cadre des écrans de compte. Téléphone : plein écran. Ordinateur : toute la largeur,
 * avec à gauche le panneau de la marque et à droite le formulaire centré.
 */
export function CadreCompte({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-fond text-encre lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <PanneauMarque />
      <div className="lg:flex lg:min-h-svh lg:items-center lg:justify-center">{children}</div>
    </div>
  )
}

function PanneauMarque() {
  return (
    <aside aria-hidden className="relative hidden overflow-hidden bg-[#15151c] text-white lg:flex lg:min-h-svh lg:flex-col lg:p-14">
      <span className="absolute -top-24 -right-24 size-[440px] rounded-full bg-peche" />
      <span className="absolute top-[46%] -left-20 size-[300px] rounded-full bg-sarc" />
      <span className="absolute top-[60%] left-[42%] size-[220px] rounded-full bg-[#4b4ba4]" />
      <span className="relative">
        <Marque inverse />
      </span>
      <div className="flex-1" />
      <div className="relative max-w-[460px]">
        <p className="ty-t2 font-light">Bienvenue sur</p>
        <p className="mt-1 text-[48px] leading-[56px] font-semibold">Sentinelle237</p>
        <p className="mt-3 ty-body text-white/85">Tes sources, ta zone et tes notes de veille, au même endroit.</p>
      </div>
    </aside>
  )
}

/* ------------------------------------------------------------------ */
/* Champs                                                              */
/* ------------------------------------------------------------------ */

const BASE_CHAMP =
  "h-[50px] w-full rounded-[12px] border bg-champ px-4 ty-body text-encre outline-none transition-colors placeholder:text-encre3 focus:border-[1.5px] focus:border-pri aria-[invalid=true]:border-err"

export function Champ({
  label,
  erreur,
  aide,
  className,
  id,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; erreur?: string | null; aide?: React.ReactNode }) {
  const auto = useId()
  const fid = id ?? auto
  return (
    <div className={className}>
      <label htmlFor={fid} className="block ty-foot text-encre2">
        {label}
      </label>
      <input
        id={fid}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={erreur ? `${fid}-err` : undefined}
        {...props}
        className={cn(BASE_CHAMP, "mt-2 border-ligne")}
      />
      {erreur && (
        <p id={`${fid}-err`} className="mt-2 ty-foot text-err">
          {erreur}
        </p>
      )}
      {aide}
    </div>
  )
}

export function ChampMotDePasse({
  label = "Mot de passe",
  erreur,
  id,
  className,
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label?: string
  erreur?: string | null
  ref?: React.Ref<HTMLInputElement>
}) {
  const [visible, setVisible] = useState(false)
  const auto = useId()
  const fid = id ?? auto
  return (
    <div className={className}>
      <label htmlFor={fid} className="block ty-foot text-encre2">
        {label}
      </label>
      <div
        className={cn(
          "mt-2 flex h-[50px] items-center rounded-[12px] border border-ligne bg-champ pr-1 pl-4 transition-colors focus-within:border-[1.5px] focus-within:border-pri",
          erreur && "border-err"
        )}
      >
        <input
          id={fid}
          type={visible ? "text" : "password"}
          aria-invalid={erreur ? true : undefined}
          aria-describedby={erreur ? `${fid}-err` : undefined}
          {...props}
          className="min-w-0 flex-1 bg-transparent ty-body text-encre outline-none placeholder:text-encre3"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          className="flex size-11 cursor-pointer items-center justify-center text-encre2 hover:text-encre"
        >
          {visible ? <EyeOff className="size-5" strokeWidth={1.8} /> : <Eye className="size-5" strokeWidth={1.8} />}
        </button>
      </div>
      {erreur && (
        <p id={`${fid}-err`} className="mt-2 ty-foot text-err">
          {erreur}
        </p>
      )}
    </div>
  )
}

export function Selecteur({
  label,
  options,
  value,
  onChange,
  placeholder,
  erreur,
  id,
  className,
}: {
  label: string
  options: string[]
  value: string
  onChange: (v: string) => void
  placeholder?: string
  erreur?: string | null
  id?: string
  className?: string
}) {
  const auto = useId()
  const fid = id ?? auto
  return (
    <div className={className}>
      <label htmlFor={fid} className="block ty-foot text-encre2">
        {label}
      </label>
      <div className="relative mt-2">
        <select
          id={fid}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={erreur ? true : undefined}
          className={cn(BASE_CHAMP, "cursor-pointer appearance-none border-ligne pr-11", !value && "text-encre3")}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute top-[17px] right-4 size-4 text-encre2" strokeWidth={2} />
      </div>
      {erreur && <p className="mt-2 ty-foot text-err">{erreur}</p>}
    </div>
  )
}

/** Code à 6 chiffres : 6 cases, un seul champ invisible (collage et remplissage auto du code SMS/e-mail). */
export function ChampCode({
  value,
  onChange,
  id,
  autoFocus,
  erreur,
  longueur = 6,
}: {
  value: string
  onChange: (v: string) => void
  id?: string
  autoFocus?: boolean
  erreur?: boolean
  longueur?: number
}) {
  const [focus, setFocus] = useState(false)
  const actif = Math.min(value.length, longueur - 1)
  return (
    <div className="relative grid grid-cols-6 gap-2">
      {Array.from({ length: longueur }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            "flex h-14 items-center justify-center rounded-[12px] border bg-champ ty-t2 font-medium tabular-nums",
            erreur ? "border-err" : focus && i === actif ? "border-[1.5px] border-pri" : "border-ligne"
          )}
        >
          {value[i] ?? ""}
        </span>
      ))}
      <input
        id={id}
        autoFocus={autoFocus}
        value={value}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={longueur}
        aria-label={`Code à ${longueur} chiffres`}
        aria-invalid={erreur || undefined}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, longueur))}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        className="absolute inset-0 cursor-text opacity-0"
      />
    </div>
  )
}

/** Liste de règles cochées (mot de passe). */
export function Regles({ regles }: { regles: { ok: boolean; texte: string }[] }) {
  return (
    <ul className="mt-3 flex flex-col gap-2" aria-label="Règles du mot de passe">
      {regles.map((r) => (
        <li key={r.texte} className={cn("flex items-center gap-2 ty-sub", r.ok ? "text-encre" : "text-encre2")}>
          {r.ok ? (
            <Check className="size-4 text-pri" strokeWidth={2.4} aria-hidden />
          ) : (
            <span aria-hidden className="size-4 rounded-full border-2 border-encre3" />
          )}
          <span>
            {r.texte}
            <span className="sr-only">{r.ok ? " : respecté" : " : à respecter"}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Message d'information ou d'erreur sous un formulaire (sans carte). */
export function Message({ type = "erreur", children }: { type?: "erreur" | "info" | "succes"; children: React.ReactNode }) {
  return (
    <p
      role={type === "erreur" ? "alert" : "status"}
      className={cn(
        "rounded-[12px] px-4 py-3 ty-sub",
        type === "erreur" && "bg-err12 text-err",
        type === "info" && "bg-pri12 text-encre",
        type === "succes" && "bg-sarc25 text-encre"
      )}
    >
      {children}
    </p>
  )
}

/** Interrupteur iOS (51 × 31). */
export function Interrupteur({
  actif,
  onChange,
  label,
  disabled,
}: {
  actif: boolean
  onChange: (v: boolean) => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={actif}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!actif)}
      className={cn(
        "flex h-[31px] w-[51px] shrink-0 cursor-pointer rounded-full p-[2px] transition-colors disabled:opacity-50",
        actif ? "justify-end bg-pri" : "justify-start bg-ligne"
      )}
    >
      <span className="size-[27px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.2)]" />
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Marque                                                              */
/* ------------------------------------------------------------------ */

/** Logo provisoire (en attendant le logo définitif) et nom. */
export function Marque({ className, inverse }: { className?: string; inverse?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="flex size-8 items-center justify-center rounded-[9px] bg-white ring-1 ring-ligne">
        <img src="/icons/logo-mark.png" alt="" className="h-5" />
      </span>
      <span className={cn("ty-hl", inverse ? "text-white" : "text-encre")}>
        Sentinelle<span className="font-light">237</span>
      </span>
    </span>
  )
}

/** Écran de démarrage : affiché pendant la restauration de la session. */
export function Demarrage() {
  return (
    <div
      role="status"
      aria-label="Chargement de Sentinelle237"
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center gap-4 bg-[#4b4ba4] text-white lg:bg-fond lg:text-transparent"
    >
      <span className="flex size-20 items-center justify-center rounded-[22px] bg-white lg:hidden">
        <img src="/icons/logo-mark.png" alt="" className="h-11" />
      </span>
      <p className="mt-2 ty-t1 lg:hidden">
        Sentinelle<span className="font-light">237</span>
      </p>
      <p className="ty-sub opacity-80 lg:hidden">L’intelligence économique au quotidien</p>
    </div>
  )
}
