import type React from "react"
import { BrandMark } from "./BrandMark"

/**
 * Écran commun aux pages d'authentification (V2, modèle « Welcome back ») :
 * formulaire à gauche sur fond blanc, aperçu du produit à droite sur un panneau rayé.
 */
export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: React.ReactNode
  subtitle: React.ReactNode
  children: React.ReactNode
  wide?: boolean
}) {
  return (
    <div className="v2-auth min-h-svh bg-white font-sans text-[#0a0a0a] antialiased lg:bg-[#e9ebf2] lg:p-10">
      <div className="mx-auto flex min-h-svh w-full max-w-[1280px] overflow-hidden bg-white lg:min-h-[calc(100svh-80px)] lg:rounded-[20px] lg:shadow-[0_30px_60px_rgba(20,24,40,0.10)]">
        <main className="flex w-full flex-col px-6 py-8 sm:px-10 lg:w-[46%] lg:border-r lg:border-[#ededef]">
          <BrandMark />
          <div className="flex flex-1 items-center justify-center py-10">
            <div className="w-full max-w-[340px]">
              <h1 className="text-[28px] leading-tight font-bold tracking-[-0.02em]">{title}</h1>
              <p className="mt-1.5 mb-7 text-[14px] text-[#6b6b72]">{subtitle}</p>
              {children}
            </div>
          </div>
        </main>
        <ProductPreview />
      </div>
    </div>
  )
}

/** Aperçu décoratif de l'application (chiffres d'illustration). */
function ProductPreview() {
  return (
    <aside aria-hidden className="v2-lines relative hidden flex-1 overflow-hidden lg:block">
      <div className="absolute top-[18%] left-8 w-[780px] rounded-l-[14px] bg-white px-5 py-[18px] shadow-[0_20px_50px_rgba(0,0,0,0.08)]">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[14px] font-bold">Bonjour, Amina</p>
            <p className="mt-0.5 text-[10px] text-[#8a8a90]">Ta veille économique du jour</p>
          </div>
          <span className="text-[10px] font-semibold">Cette semaine</span>
        </div>
        <div className="mt-3.5 grid grid-cols-4 gap-2.5">
          <PreviewStat label="Flux suivis" value="24" badge="+2" tone="green" />
          <div className="-translate-y-1 rounded-[12px] bg-[#141414] px-3 py-2.5 text-white shadow-[0_10px_24px_rgba(0,0,0,0.25)]">
            <p className="text-[10px] text-[#b5b5ba]">Articles du jour</p>
            <p className="mt-4 text-[22px] font-bold">
              1 284 <span className="rounded-[5px] bg-[#2a2a2a] px-1.5 py-0.5 text-[9px] font-medium text-[#ddd]">+12 %</span>
            </p>
          </div>
          <PreviewStat label="Alertes" value="7" badge="3 non lues" tone="red" />
          <PreviewStat label="Enquêtes" value="4" />
        </div>
        <div className="mt-4 flex w-fit gap-1 rounded-[8px] bg-[#f4f4f5] p-[3px] text-[10px]">
          <span className="rounded-[6px] bg-white px-2.5 py-1 font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.08)]">Pour toi</span>
          <span className="px-2.5 py-1 text-[#7a7a80]">Alertes</span>
          <span className="px-2.5 py-1 text-[#7a7a80]">Enquêtes</span>
        </div>
        <div className="mt-3 rounded-[12px] border border-[#ededef] p-3">
          <div className="flex justify-between">
            <p className="text-[12px] font-semibold">Volume d’articles par thème</p>
            <span className="text-[9px] text-[#6b6b72]">
              <span className="text-[#4a7bea]">●</span> Économie <span className="text-[#e9a23b]">●</span> Énergie
            </span>
          </div>
          <svg viewBox="0 0 660 180" className="mt-1.5 h-[180px] w-full">
            <g stroke="#f0f0f2">
              <line x1="0" y1="30" x2="660" y2="30" />
              <line x1="0" y1="75" x2="660" y2="75" />
              <line x1="0" y1="120" x2="660" y2="120" />
              <line x1="0" y1="165" x2="660" y2="165" />
            </g>
            <path d="M0 110 C60 100 80 40 130 40 C190 40 200 110 260 115 C330 120 380 125 430 120 C480 115 500 70 540 75 C590 80 610 105 660 90 L660 170 L0 170Z" fill="#eef3fd" />
            <path d="M0 110 C60 100 80 40 130 40 C190 40 200 110 260 115 C330 120 380 125 430 120 C480 115 500 70 540 75 C590 80 610 105 660 90" fill="none" stroke="#4a7bea" strokeWidth="2" />
            <path d="M0 130 C50 125 60 90 110 100 C170 112 200 95 250 110 C320 130 370 135 430 125 C470 118 480 60 520 62 C560 64 600 100 660 140" fill="none" stroke="#e9a23b" strokeWidth="2" />
            <line x1="430" y1="20" x2="430" y2="170" stroke="#333" />
          </svg>
        </div>
      </div>
    </aside>
  )
}

function PreviewStat({ label, value, badge, tone }: { label: string; value: string; badge?: string; tone?: "green" | "red" }) {
  return (
    <div className="rounded-[12px] border border-[#ededef] px-3 py-2.5">
      <p className="text-[10px] text-[#6b6b72]">{label}</p>
      <p className="mt-4 text-[22px] font-bold">
        {value}{" "}
        {badge && (
          <span
            className={
              tone === "red"
                ? "rounded-[5px] bg-[#fdecec] px-1.5 py-0.5 text-[9px] font-medium text-[#c24141]"
                : "rounded-[5px] bg-[#eef6ef] px-1.5 py-0.5 text-[9px] font-medium text-[#2e7d46]"
            }
          >
            {badge}
          </span>
        )}
      </p>
    </div>
  )
}
