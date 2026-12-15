/**
 * Primitives visuelles de Sentinelle237, restylées en V3 (blanc, indigo, filets, typographie ty-*).
 * Les couleurs viennent des tokens `--color-m-*` (index.css) : thème clair pour l'app,
 * thème sombre pour l'admin (classe `.v2-dark` sur le conteneur).
 */
import * as React from "react"
import { ChevronDownIcon, ChevronLeft, ChevronRight, XIcon } from "lucide-react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { Select as SelectPrimitive } from "@base-ui/react/select"
import { cn } from "@/lib/utils"
import { initials, mButtonClasses, type ButtonSize, type ButtonVariant } from "./mira-styles"

/* ------------------------------------------------------------------ */
/* Cartes                                                              */
/* ------------------------------------------------------------------ */

type CardTone = "white" | "dark" | "ink" | "panel" | "surface"

// V3 : fond blanc et filet, pas d'ombre ; « dark » devient l'aplat indigo, « surface » le gris des groupes
const CARD_TONES: Record<CardTone, string> = {
  // Téléphone : section à plat sur le fond blanc ; ordinateur : bloc à filet
  white: "bg-fond text-encre md:border md:border-ligne max-md:rounded-none max-md:p-0",
  dark: "bg-pri text-surpri",
  ink: "bg-encre text-fond",
  panel: "bg-fond text-encre md:border md:border-ligne max-md:rounded-none max-md:p-0",
  surface: "bg-groupe text-encre",
}

export function MCard({
  tone = "white",
  reveal = true,
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { tone?: CardTone; reveal?: boolean }) {
  return (
    <section
      className={cn(
        "relative flex min-w-0 flex-col overflow-hidden rounded-[20px] p-5 sm:p-6",
        reveal && "m-scroll-reveal",
        CARD_TONES[tone],
        className
      )}
      {...props}
    >
      {children}
    </section>
  )
}

export function MCardHeader({
  title,
  subtitle,
  action,
  dark,
  className,
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  action?: React.ReactNode
  dark?: boolean
  className?: string
}) {
  return (
    <header className={cn("flex items-start justify-between gap-4", className)}>
      <div className="min-w-0">
        <h2 className="ty-t3">{title}</h2>
        {subtitle && (
          <p className={cn("mt-1 max-w-[56ch] ty-foot text-pretty", dark ? "opacity-80" : "text-encre2")}>
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  )
}

/** Bloc interne : séparé par un filet (V3 : pas de carte dans une carte). */
export function MTile({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("flex min-w-0 flex-col border-t border-ligne pt-4", className)} {...props}>
      {children}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Pastilles / badges                                                  */
/* ------------------------------------------------------------------ */

export type PillTone = "lime" | "sand" | "peach" | "neutral" | "dark" | "glass" | "white"

const PILL_TONES: Record<PillTone, string> = {
  lime: "bg-pri12 text-pri",
  sand: "bg-peche25 text-encre",
  peach: "bg-peche25 text-encre",
  neutral: "bg-groupe text-encre",
  dark: "bg-pri text-surpri",
  glass: "bg-white/15 text-white",
  white: "bg-fond text-encre border border-ligne",
}

export function MPill({
  tone = "neutral",
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: PillTone }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-[12px] leading-none font-medium whitespace-nowrap",
        PILL_TONES[tone],
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
}

export function MDot({ className }: { className?: string }) {
  return <span className={cn("inline-block size-[6px] shrink-0 rounded-full", className)} />
}

/* ------------------------------------------------------------------ */
/* Boutons                                                             */
/* ------------------------------------------------------------------ */

export const MButton = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }
>(function MButton({ variant = "dark", size = "md", className, type = "button", ...props }, ref) {
  return <button ref={ref} type={type} className={mButtonClasses(variant, size, className)} {...props} />
})

/** Bouton rond à icône (recherche, cloche, options…) du modèle. */
export const MIconButton = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; size?: "md" | "sm"; tone?: "soft" | "white" | "glass" }
>(function MIconButton({ label, size = "md", tone = "soft", className, type = "button", ...props }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "flex shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors [&_svg]:size-[18px]",
        size === "md" ? "size-11" : "size-9 [&_svg]:size-4",
        tone === "soft" && "bg-champ text-encre hover:bg-ligne",
        tone === "white" && "bg-fond text-encre border border-ligne hover:bg-champ",
        tone === "glass" && "bg-[#101016]/55 text-white hover:bg-[#101016]/70",
        className
      )}
      {...props}
    />
  )
})

/** Petit libellé de section. */
export function MTag({ children, className }: { children: React.ReactNode; onDark?: boolean; className?: string }) {
  return <span className={cn("ty-cap text-encre2", className)}>{children}</span>
}

export function MLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("ty-cap text-encre2", className)}>{children}</span>
}

/* ------------------------------------------------------------------ */
/* Filtres en pastilles (clair) / capsule (sombre)                     */
/* ------------------------------------------------------------------ */

export function MSegmented<T extends string>({
  value,
  onChange,
  items,
  className,
  itemClassName,
}: {
  value: T
  onChange: (value: T) => void
  items: { value: T; label: React.ReactNode }[]
  className?: string
  itemClassName?: string
}) {
  return (
    <div
      role="tablist"
      className={cn("flex items-center gap-0.5 rounded-[10px] bg-groupe p-0.5", className)}
    >
      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              "flex h-8 cursor-pointer items-center justify-center gap-2 rounded-[8px] px-4 ty-sub whitespace-nowrap text-encre transition-colors",
              active ? "bg-fond font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.08)]" : "hover:text-pri",
              itemClassName
            )}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* En-tête de page                                                     */
/* ------------------------------------------------------------------ */

export function MHero({
  title,
  subtitle,
  stats,
  aside,
}: {
  title: React.ReactNode
  subtitle: React.ReactNode
  stats?: { value: React.ReactNode; label: string; dot: string }[]
  aside?: React.ReactNode
}) {
  const cleanSubtitle = typeof subtitle === "string" ? subtitle.replace(/\.$/, "") : subtitle
  const raw = typeof title === "string" ? title.replace(/\.$/, "") : title
  // V3 : grand titre iOS, sous-titre, chiffres clés séparés par des filets
  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="ty-lt">{raw}</h1>
          {cleanSubtitle && <p className="mt-1 ty-sub text-encre2">{cleanSubtitle}</p>}
        </div>
        {aside}
      </div>
      {stats && stats.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-ligne py-4 sm:flex sm:flex-wrap sm:gap-x-0">
          {stats.map((s, i) => (
            <div key={s.label} className={cn("flex flex-col", i > 0 && "sm:border-l sm:border-ligne sm:pl-6", "sm:pr-6")}>
              <dt className="order-2 ty-foot text-encre2">{s.label}</dt>
              <dd className="order-1 ty-t1 tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Champs de formulaire (modèle de connexion : bordés, coins doux)     */
/* ------------------------------------------------------------------ */

const FIELD =
  "w-full rounded-[12px] border border-ligne bg-champ px-4 ty-body text-encre placeholder:text-encre3 outline-none transition-colors focus-visible:border-[1.5px] focus-visible:border-pri disabled:opacity-60"

export const MInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function MInput({ className, ...props }, ref) {
    return <input ref={ref} className={cn(FIELD, "h-[50px]", className)} {...props} />
  }
)

export const MTextarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function MTextarea({ className, ...props }, ref) {
    return <textarea ref={ref} className={cn(FIELD, "min-h-28 resize-y py-3 leading-[1.5]", className)} {...props} />
  }
)

export function MField({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string
  htmlFor?: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="ty-foot text-encre2">
        {label}
        {hint && <span className="ml-1 text-encre3">{hint}</span>}
      </label>
      {children}
    </div>
  )
}

export function MSwitch({
  checked,
  onChange,
  id,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  id?: string
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "flex h-[31px] w-[51px] shrink-0 cursor-pointer items-center rounded-full p-[2px] transition-colors",
        checked ? "justify-end bg-pri" : "justify-start bg-ligne"
      )}
    >
      <span className="size-[27px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.2)]" />
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Select (base-ui)                                                    */
/* ------------------------------------------------------------------ */

export function MSelect<T extends string>({
  value,
  onChange,
  options,
  className,
  ariaLabel,
  placeholder,
  id,
}: {
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string; icon?: React.ReactNode }[]
  className?: string
  ariaLabel?: string
  placeholder?: string
  id?: string
}) {
  return (
    <SelectPrimitive.Root items={options} value={value} onValueChange={(v) => v !== null && onChange(v as T)}>
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          "flex h-[50px] cursor-pointer items-center justify-between gap-2 rounded-[12px] border border-ligne bg-champ pr-3 pl-4 ty-body text-encre outline-none focus-visible:border-[1.5px] focus-visible:border-pri",
          className
        )}
      >
        <SelectPrimitive.Value className="truncate data-placeholder:text-encre3" placeholder={placeholder} />
        <SelectPrimitive.Icon render={<ChevronDownIcon className="size-4 text-encre2" />} />
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Positioner sideOffset={6} alignItemWithTrigger={false} className="z-50 outline-none">
          <SelectPrimitive.Popup className="max-h-[min(22rem,var(--available-height))] min-w-(--anchor-width) overflow-y-auto rounded-[14px] border border-ligne bg-fond p-1.5 ty-sub text-encre shadow-[var(--m-float-shadow)] outline-none transition-opacity duration-150 data-starting-style:opacity-0 data-ending-style:opacity-0">
            <SelectPrimitive.List>
              {options.map((o) => (
                <SelectPrimitive.Item
                  key={o.value}
                  value={o.value}
                  className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-[10px] px-3 outline-none select-none data-highlighted:bg-groupe data-selected:font-semibold data-selected:text-pri"
                >
                  <SelectPrimitive.ItemText className="flex items-center gap-2">
                    {o.icon}
                    {o.label}
                  </SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator>
                    <MDot className="bg-pri" />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.List>
          </SelectPrimitive.Popup>
        </SelectPrimitive.Positioner>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}

/* ------------------------------------------------------------------ */
/* Boîte de dialogue                                                   */
/* ------------------------------------------------------------------ */

export function MDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
  media,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: React.ReactNode
  description?: React.ReactNode
  children?: React.ReactNode
  footer?: React.ReactNode
  className?: string
  media?: React.ReactNode
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-[#101016]/45 transition-opacity duration-150 data-starting-style:opacity-0 data-ending-style:opacity-0" />
        <DialogPrimitive.Popup
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-[20px] bg-fond p-6 text-encre shadow-[var(--m-float-shadow)] outline-none transition-[opacity,scale] duration-150 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0",
            className
          )}
        >
          {media}
          <div className={cn(!media && "pr-10")}>
            <DialogPrimitive.Title className="ty-t2">{title}</DialogPrimitive.Title>
            {description && (
              <DialogPrimitive.Description className="mt-1.5 ty-sub text-encre2">{description}</DialogPrimitive.Description>
            )}
          </div>
          <DialogPrimitive.Close
            aria-label="Fermer"
            className="absolute top-4 right-4 flex size-11 cursor-pointer items-center justify-center rounded-full bg-champ text-encre transition-colors hover:bg-ligne"
          >
            <XIcon className="size-4" />
          </DialogPrimitive.Close>
          {children}
          {footer && <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">{footer}</div>}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

/* ------------------------------------------------------------------ */
/* Pagination                                                          */
/* ------------------------------------------------------------------ */

export function MPagination({
  page,
  totalPages,
  onChange,
}: {
  page: number
  totalPages: number
  onChange: (page: number) => void
}) {
  if (totalPages <= 1) return null
  return (
    <div className="flex items-center justify-center gap-2">
      <MButton variant="white" size="icon-sm" aria-label="Page précédente" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft />
      </MButton>
      <span className="min-w-14 text-center ty-foot font-medium text-encre tabular-nums">
        {page} / {totalPages}
      </span>
      <MButton variant="white" size="icon-sm" aria-label="Page suivante" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        <ChevronRight />
      </MButton>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* États vides / chargement                                            */
/* ------------------------------------------------------------------ */

export function MEmpty({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("py-14 text-center ty-sub text-encre2", className)}>{children}</p>
}

export function MSkeleton({ className }: { className?: string }) {
  return <span className={cn("block animate-pulse rounded-[12px] bg-groupe", className)} />
}

/* ------------------------------------------------------------------ */
/* Avatar à initiales                                                  */
/* ------------------------------------------------------------------ */

export function MAvatar({ name, className }: { name?: string | null; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full bg-peche text-[11px] font-semibold text-[#15151c]",
        className
      )}
    >
      {initials(name)}
    </span>
  )
}

/** Conservé pour compatibilité : la V2 n'a pas de halos d'arrière-plan. */
export function MBackground() {
  return null
}

/* ------------------------------------------------------------------ */
/* Dock flottant (mobile) : pilule blanche, boutons ronds              */
/* ------------------------------------------------------------------ */

export type DockItem = {
  key: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  active?: boolean
  badge?: number
  onClick: () => void
}

export function MDock({ items, className }: { items: DockItem[]; className?: string }) {
  return (
    <nav
      aria-label="Navigation rapide"
      className={cn(
        "fixed bottom-[calc(14px+env(safe-area-inset-bottom))] left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-m-surface p-1.5 shadow-[var(--m-float-shadow)] [.v2-dark_&]:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08),var(--m-float-shadow)]",
        className
      )}
    >
      {items.map(({ key, label, icon: Icon, active, badge, onClick }) => (
        <button
          key={key}
          type="button"
          onClick={onClick}
          aria-label={label}
          title={label}
          aria-current={active ? "page" : undefined}
          className={cn(
            "relative flex size-12 cursor-pointer items-center justify-center rounded-full transition-[background-color,box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-m-ink/40",
            active ? "bg-m-ink text-m-bg" : "bg-m-surface-2 text-m-ink hover:bg-m-surface-3"
          )}
        >
          <Icon className="size-[19px]" />
          {badge !== undefined && badge > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] rounded-full bg-m-ink px-1 text-center text-[10px] leading-[18px] font-semibold text-m-bg tabular-nums">
              {badge > 99 ? "99+" : badge}
            </span>
          )}
        </button>
      ))}
    </nav>
  )
}
