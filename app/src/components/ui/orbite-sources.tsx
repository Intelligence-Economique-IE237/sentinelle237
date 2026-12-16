import { useState, type CSSProperties, type ReactNode } from "react"
import { FileText, Gavel, Megaphone, Newspaper, Rss, Globe } from "lucide-react"
import SphereParticules from "@/components/ui/sphere-particules"

/**
 * Orbites des sources (d'après le composant « orbiting circles » de 21st.dev) :
 * trois demi-anneaux centrés en bas, une sphère de particules au centre,
 * les sources qui tournent sur les anneaux, chacune restant droite.
 *
 * Logos officiels : `app/public/landing/logos/<code>.png`, carrés, fond transparent.
 * On utilise le fichier officiel tel quel (ni recadrage, ni recoloration), uniquement pour désigner
 * une source suivie. Sans fichier, le sigle s'affiche.
 */

type Element = { cle: string; nom: string; angle: number; logo?: string; sigle?: string; icone?: ReactNode }

const ORBITES: { taille: string; duree: number; elements: Element[] }[] = [
  {
    taille: "w-110 h-110 md:w-180 md:h-180",
    duree: 22,
    elements: [
      { cle: "rss", nom: "Flux RSS", angle: -60, icone: <Rss /> },
      { cle: "pdf", nom: "PDF officiels", angle: 0, icone: <FileText /> },
      { cle: "presse", nom: "Presse", angle: 60, icone: <Newspaper /> },
      { cle: "ao", nom: "Appels d’offres", angle: 120, icone: <Gavel /> },
      { cle: "communiques", nom: "Communiqués", angle: 180, icone: <Megaphone /> },
      { cle: "web", nom: "Pages web sans RSS", angle: 240, icone: <Globe /> },
    ],
  },
  {
    taille: "w-150 h-150 md:w-220 md:h-220",
    duree: 30,
    elements: [
      { cle: "beac", nom: "BEAC", sigle: "BEAC", logo: "beac", angle: -45 },
      { cle: "cobac", nom: "COBAC", sigle: "COBAC", logo: "cobac", angle: 45 },
      { cle: "cemac", nom: "CEMAC", sigle: "CEMAC", logo: "cemac", angle: 135 },
      { cle: "minfi", nom: "Ministère des Finances", sigle: "MINFI", logo: "minfi", angle: 225 },
    ],
  },
  {
    taille: "w-180 h-180 md:w-265 md:h-265",
    duree: 38,
    elements: [
      { cle: "presidence", nom: "Présidence de la République", sigle: "PRC", logo: "presidence", angle: -72 },
      { cle: "dgi", nom: "Direction générale des impôts", sigle: "DGI", logo: "dgi", angle: 0 },
      { cle: "art", nom: "Agence de régulation des télécommunications", sigle: "ART", logo: "art", angle: 72 },
      { cle: "armp", nom: "Agence de régulation des marchés publics", sigle: "ARMP", logo: "armp", angle: 144 },
      { cle: "dgb", nom: "Direction générale du budget", sigle: "DGB", logo: "dgb", angle: 216 },
    ],
  },
]

function Logo({ code, nom, sigle }: { code: string; nom: string; sigle: string }) {
  const [absent, setAbsent] = useState(false)
  if (absent) return <span className="text-[10px] font-bold tracking-tight text-encre2 md:text-[12px]">{sigle}</span>
  return (
    <img
      src={`/landing/logos/${code}.png`}
      alt={nom}
      onError={() => setAbsent(true)}
      className="size-full object-contain"
      draggable={false}
    />
  )
}

export default function OrbiteSources() {
  return (
    <div className="relative flex h-110 w-full justify-center overflow-hidden md:h-160">
      <style>{`
        @keyframes orbite-h { from { transform: rotate(var(--depart)) } to { transform: rotate(calc(var(--depart) + 360deg)) } }
        @keyframes orbite-ah { from { transform: rotate(var(--depart)) } to { transform: rotate(calc(var(--depart) - 360deg)) } }
        @keyframes contre-h { from { transform: rotate(var(--redresse, 0deg)) } to { transform: rotate(calc(var(--redresse, 0deg) - 360deg)) } }
        @keyframes contre-ah { from { transform: rotate(var(--redresse, 0deg)) } to { transform: rotate(calc(var(--redresse, 0deg) + 360deg)) } }
        @media (prefers-reduced-motion: reduce) { .orbite-anim { animation: none !important } }
      `}</style>

      {/* Sphère de particules au centre */}
      <div className="pointer-events-none absolute bottom-0 left-1/2 z-10 aspect-square w-75 -translate-x-1/2 translate-y-1/2 md:w-145">
        <SphereParticules />
      </div>

      {ORBITES.map((orbite, index) => {
        const horaire = index % 2 === 0
        return (
          <div
            key={index}
            className={`absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 rounded-full border border-ligne ${orbite.taille}`}
          >
            {orbite.elements.map((el) => (
              <div
                key={el.cle}
                className="orbite-anim absolute top-0 left-1/2 -ml-7 flex h-1/2 origin-bottom flex-col items-center justify-start md:-ml-8"
                style={
                  {
                    "--depart": `${el.angle}deg`,
                    animation: `${horaire ? "orbite-h" : "orbite-ah"} ${orbite.duree}s linear infinite`,
                  } as CSSProperties
                }
              >
                <div
                  title={el.nom}
                  className={
                    el.icone
                      ? "orbite-anim relative z-10 -mt-6 flex size-12 items-center justify-center rounded-full bg-pri text-white md:-mt-7 md:size-14 [&_svg]:size-5 md:[&_svg]:size-6"
                      : "orbite-anim relative z-10 -mt-7 flex size-14 items-center justify-center rounded-full border border-ligne bg-white p-2.5 md:-mt-8 md:size-16 md:p-3"
                  }
                  style={
                    {
                      "--redresse": `${-el.angle}deg`,
                      animation: `${horaire ? "contre-h" : "contre-ah"} ${orbite.duree}s linear infinite`,
                    } as CSSProperties
                  }
                >
                  {el.icone ?? <Logo code={el.logo!} nom={el.nom} sigle={el.sigle!} />}
                </div>
              </div>
            ))}
          </div>
        )
      })}
    </div>
  )
}
