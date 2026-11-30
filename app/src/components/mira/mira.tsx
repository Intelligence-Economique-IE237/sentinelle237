/**
 * Primitives visuelles de Sentinelle237 — V2.
 * Les couleurs viennent des tokens `--color-m-*` (index.css) : thème clair pour l'app,
 * thème sombre pour l'admin (classe `.v2-dark` sur le conteneur).
 */
import * as React from "react"
import { ChevronDownIcon, ChevronLeft, ChevronRight, XIcon } from "lucide-react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { Select as SelectPrimitive } from "@base-ui/react/select"
import { cn } from "@/lib/utils"
import { PageChromeContext, initials, mButtonClasses, type ButtonSize, type ButtonVariant } from "./mira-styles"

/* ------------------------------------------------------------------ */
/* Cartes                                                              */
/* ------------------------------------------------------------------ */

type CardTone = "white" | "dark" | "ink" | "panel" | "surface"

const CARD_TONES: Record<CardTone, string> = {
  white: "bg-m-surface text-m-ink shadow-[var(--m-card-shadow)]",
  dark: "bg-m-feature text-white",
  ink: "bg-m-ink text-m-bg",
  panel: "bg-m-panel text-m-ink",
  surface: "bg-m-surface-2 text-m-ink",
}

export function MCard({
  tone = "white",
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { tone?: CardTone }) {
  return (
    <section
      className={cn("relative flex min-w-0 flex-col overflow-hidden rounded-[24px] p-5 sm:p-6", CARD_TONES[tone], className)}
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
        <h2 className="text-[17px] leading-tight font-semibold tracking-[-0.01em]">{title}</h2>
        {subtitle && (
          <p className={cn("mt-1 max-w-[48ch] text-[13px] leading-[1.5] text-pretty", dark ? "text-white/70" : "text-m-soft")}>
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  )
}

/** Sous-carte (tuile interne). */
export function MTile({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("flex min-w-0 flex-col rounded-[16px] bg-m-surface-2 p-4", className)} {...props}>
      {children}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Pastilles / badges                                                  */
/* ------------------------------------------------------------------ */

export type PillTone = "lime" | "sand" | "peach" | "neutral" | "dark" | "glass" | "white"

const PILL_TONES: Record<PillTone, string> = {
  lime: "bg-m-lime text-m-ink",
  sand: "bg-m-sand text-m-ink",
  peach: "bg-m-peach text-m-orange-text",
  neutral: "bg-m-surface-3 text-m-strong",
  dark: "bg-m-shiraz text-white",
  glass: "bg-white/15 text-white",
  white: "bg-m-surface text-m-strong shadow-[inset_0_0_0_1px_var(--color-m-line)]",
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
        "inline-flex h-[22px] shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] leading-none font-medium whitespace-nowrap",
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
        "flex shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 focus-visible:ring-m-ink/40 [&_svg]:size-[18px]",
        size === "md" ? "size-11" : "size-9 [&_svg]:size-4",
        tone === "soft" && "bg-m-surface/80 text-m-ink shadow-[0_1px_3px_rgba(0,0,0,0.06)] hover:bg-m-surface",
        tone === "white" && "bg-m-surface text-m-ink shadow-[inset_0_0_0_1px_var(--color-m-line)] hover:bg-m-surface-2",
        tone === "glass" && "bg-white/25 text-white backdrop-blur-md hover:bg-white/35",
        className
      )}
      {...props}
    />
  )
})

/** Petit libellé de section. */
export function MTag({ children, className }: { children: React.ReactNode; onDark?: boolean; className?: string }) {
  return <span className={cn("text-[12px] font-medium text-m-soft", className)}>{children}</span>
}

export function MLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("text-[12px] font-medium text-m-soft", className)}>{children}</span>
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
      className={cn(
        "flex items-center gap-2 [.v2-dark_&]:gap-0.5 [.v2-dark_&]:rounded-full [.v2-dark_&]:bg-m-surface [.v2-dark_&]:p-[5px] [.v2-dark_&]:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]",
        className
      )}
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
              "flex h-[38px] cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-[13px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-m-ink/40",
              active
                ? "bg-m-ink text-m-bg [.v2-dark_&]:bg-m-surface-4 [.v2-dark_&]:text-m-ink"
                : "bg-m-surface text-m-strong shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:text-m-ink [.v2-dark_&]:bg-transparent [.v2-dark_&]:text-m-soft [.v2-dark_&]:shadow-none",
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
  const { titleInShell } = React.useContext(PageChromeContext)
  const cleanSubtitle = typeof subtitle === "string" ? subtitle.replace(/\.$/, "") : subtitle

  // Dans l'app, le titre et la date sont déjà dans l'en-tête de la coque :
  // on ne garde que le sous-titre et les compteurs, en pastilles.
  if (titleInShell) {
    if (!cleanSubtitle && !stats?.length && !aside) return null
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        {cleanSubtitle && <p className="text-[14px] text-m-soft">{cleanSubtitle}</p>}
        <div className="flex flex-wrap items-center gap-2">
          {stats?.map((s) => (
            <span
              key={s.label}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-m-surface px-3.5 text-[13px] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
            >
              <span className="font-semibold tabular-nums">{s.value}</span>
              <span className="text-m-soft">{s.label.toLowerCase()}</span>
            </span>
          ))}
          {aside}
        </div>
      </div>
    )
  }

  // Admin (modèle sombre) : « Bienvenue, Prénom » avec le prénom atténué, gros chiffres à droite.
  const raw = typeof title === "string" ? title.replace(/\.$/, "") : title
  let titleNode: React.ReactNode = raw
  if (typeof raw === "string" && raw.includes(", ")) {
    const [lead, ...rest] = raw.split(", ")
    titleNode = (
      <>
        {lead}, <span className="text-[#a9a6d6]">{rest.join(", ")}</span>
      </>
    )
  }
  return (
    <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        <h1 className="text-[30px] leading-[1.1] font-medium tracking-[-0.02em] sm:text-[34px]">{titleNode}</h1>
        {cleanSubtitle && <p className="mt-2 text-[14px] text-m-soft">{cleanSubtitle}</p>}
      </div>
      {stats && stats.length > 0 && (
        <dl className="flex flex-wrap gap-x-9 gap-y-4">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col items-end">
              <dd className="text-[40px] leading-none font-medium tracking-[-0.03em] tabular-nums sm:text-[46px]">{s.value}</dd>
              <dt className="mt-1.5 text-[13px] text-m-body">{s.label}</dt>
            </div>
          ))}
        </dl>
      )}
      {aside}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Champs de formulaire (modèle de connexion : bordés, coins doux)     */
/* ------------------------------------------------------------------ */

const FIELD =
  "w-full rounded-[12px] border border-m-line bg-m-surface px-3.5 text-sm text-m-ink shadow-[0_1px_2px_rgba(0,0,0,0.04)] placeholder:text-m-muted outline-none transition-[border-color,box-shadow] focus-visible:border-m-ink/40 focus-visible:ring-3 focus-visible:ring-m-ink/8 disabled:opacity-60"

export const MInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function MInput({ className, ...props }, ref) {
    return <input ref={ref} className={cn(FIELD, "h-11", className)} {...props} />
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
      <label htmlFor={htmlFor} className="text-[13px] font-semibold text-m-ink">
        {label}
        {hint && <span className="ml-1 font-normal text-m-muted">{hint}</span>}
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
        "flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-m-ink/40",
        checked ? "justify-end bg-m-shiraz" : "justify-start bg-m-surface-4"
      )}
    >
      <span className="size-5 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.2)]" />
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
          "flex h-11 cursor-pointer items-center justify-between gap-2 rounded-full border border-m-line bg-m-surface pr-3 pl-4 text-sm text-m-ink outline-none focus-visible:ring-2 focus-visible:ring-m-ink/30",
          className
        )}
      >
        <SelectPrimitive.Value className="truncate data-placeholder:text-m-muted" placeholder={placeholder} />
        <SelectPrimitive.Icon render={<ChevronDownIcon className="size-4 text-m-muted" />} />
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Positioner sideOffset={6} alignItemWithTrigger={false} className="z-50 outline-none">
          <SelectPrimitive.Popup className="max-h-[min(22rem,var(--available-height))] min-w-(--anchor-width) overflow-y-auto rounded-2xl border border-m-line bg-m-surface p-1.5 text-sm text-m-ink shadow-[var(--m-float-shadow)] outline-none transition-opacity duration-150 data-starting-style:opacity-0 data-ending-style:opacity-0">
            <SelectPrimitive.List>
              {options.map((o) => (
                <SelectPrimitive.Item
                  key={o.value}
                  value={o.value}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 outline-none select-none data-highlighted:bg-m-surface-3 data-selected:font-medium"
                >
                  <SelectPrimitive.ItemText className="flex items-center gap-2">
                    {o.icon}
                    {o.label}
                  </SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator>
                    <MDot className="bg-m-ink" />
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
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/30 transition-opacity duration-150 data-starting-style:opacity-0 data-ending-style:opacity-0" />
        <DialogPrimitive.Popup
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-[24px] bg-m-surface p-6 text-m-ink shadow-[var(--m-float-shadow)] outline-none transition-[opacity,scale] duration-150 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0",
            className
          )}
        >
          {media}
          <div className={cn(!media && "pr-10")}>
            <DialogPrimitive.Title className="text-[20px] leading-tight font-semibold tracking-[-0.02em]">{title}</DialogPrimitive.Title>
            {description && (
              <DialogPrimitive.Description className="mt-1.5 text-sm leading-[1.5] text-m-soft">{description}</DialogPrimitive.Description>
            )}
          </div>
          <DialogPrimitive.Close
            aria-label="Fermer"
            className="absolute top-5 right-5 flex size-9 cursor-pointer items-center justify-center rounded-full border border-m-line bg-m-surface text-m-ink transition-colors hover:bg-m-surface-2"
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
      <span className="min-w-14 text-center text-[13px] font-medium text-m-ink tabular-nums">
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
  return <p className={cn("py-14 text-center text-sm text-m-muted", className)}>{children}</p>
}

export function MSkeleton({ className }: { className?: string }) {
  return <span className={cn("block animate-pulse rounded-xl bg-m-surface-4", className)} />
}

/* ------------------------------------------------------------------ */
/* Avatar à initiales                                                  */
/* ------------------------------------------------------------------ */

export function MAvatar({ name, className }: { name?: string | null; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full bg-m-avatar text-[11px] font-semibold text-m-ink [.v2-dark_&]:text-[#1b1b1e]",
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
            active
              ? "bg-m-lime text-m-ink shadow-[inset_0_0_0_2px_var(--color-m-surface),0_0_16px_rgba(60,190,100,0.45)] [.v2-dark_&]:bg-white [.v2-dark_&]:text-[#111] [.v2-dark_&]:shadow-none"
              : "bg-m-surface-3 text-m-ink hover:bg-m-surface-4"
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
