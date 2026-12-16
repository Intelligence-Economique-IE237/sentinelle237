import { useEffect, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import "@fontsource/tangerine/700.css"
import "@fontsource/eb-garamond/400.css"
import {
  ArrowRight,
  Bell,
  Building2,
  Check,
  FileText,
  Landmark,
  Menu,
  Newspaper,
  PenLine,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react"
import { Marque } from "@/components/v3/ui"
import { cn } from "@/lib/utils"

/**
 * Images de la landing.
 *
 * Pour remplacer une image, dépose un fichier portant exactement ce nom dans `app/public/landing/`.
 * Tant que le fichier n'existe pas, la page affiche l'illustration dessinée en code à la place :
 * rien ne casse si une image manque.
 */
const IMAGES = {
  /** Hero, à droite : remplace tout le téléphone (ex. une main qui tient un téléphone, fond transparent). */
  hero: "/landing/hero.png",
  /** Écran affiché dans le téléphone du hero, si `hero.png` est absent (capture 390 × 844, en 2×). */
  ecranFil: "/landing/ecran-fil.png",
  /** Grande photo de la section « Une seule plateforme » (paysage, environ 1200 × 640). */
  plateforme: "/landing/plateforme.jpg",
  /** Personne détourée de la section « Conçu à Yaoundé » (PNG transparent, portrait). */
  equipe: "/landing/equipe.png",
  /** Écran du téléphone de l'appel final (capture 390 × 844, en 2×). */
  ecranFinal: "/landing/ecran-cauri.webp",
}

/** Section Tarifs et lien « Tarifs » du menu : masqués tant que la tarification n'est pas arrêtée. Passer à true pour les afficher. */
const AFFICHER_TARIFS = false

/** Prix de l'offre Organisation (décidés dans la feuille de route). */
const PRIX = { mois: "49 200", an: "492 000" }

/** Affiche l'image si le fichier existe, sinon l'illustration de repli. */
function Visuel({ src, alt, className, children }: { src: string; alt: string; className?: string; children: ReactNode }) {
  const [etat, setEtat] = useState<"attente" | "ok" | "absente">("attente")
  if (etat === "ok") return <img src={src} alt={alt} className={className} />
  return (
    <>
      {children}
      {etat === "attente" && (
        <img src={src} alt="" hidden onLoad={() => setEtat("ok")} onError={() => setEtat("absente")} />
      )}
    </>
  )
}

function Pastille({ children, sombre }: { children: ReactNode; sombre?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-[13px] font-medium",
        sombre ? "bg-white/10 text-white/80" : "bg-groupe text-encre2"
      )}
    >
      {children}
    </span>
  )
}

/** Bouton pilule avec la flèche dans un rond, comme sur la maquette. */
function BoutonFleche({ to, children, ton = "pri", className }: { to: string; children: ReactNode; ton?: "pri" | "encre" | "clair"; className?: string }) {
  const couleurs = {
    pri: "bg-pri text-white hover:bg-[#5a5ab2]",
    encre: "bg-encre text-white hover:bg-[#2c2c34]",
    clair: "bg-white text-encre ring-1 ring-ligne hover:bg-groupe",
  }[ton]
  return (
    <Link
      to={to}
      className={cn(
        "inline-flex min-h-12 items-center gap-3 whitespace-nowrap rounded-full py-1.5 pr-1.5 pl-5 text-[15px] font-semibold transition-colors",
        couleurs,
        className
      )}
    >
      {children}
      <span
        className={cn(
          "flex size-9 items-center justify-center rounded-full",
          ton === "clair" ? "bg-encre text-white" : "bg-white text-encre"
        )}
      >
        <ArrowRight className="size-4" strokeWidth={2.2} />
      </span>
    </Link>
  )
}

function TitreSection({ pastille, titre, texte, centre }: { pastille: string; titre: ReactNode; texte?: ReactNode; centre?: boolean }) {
  return (
    <div className={cn(centre && "mx-auto max-w-[680px] text-center")}>
      <Pastille>{pastille}</Pastille>
      <h2 className="mt-4 text-[34px] leading-[1.1] font-medium tracking-[-0.02em] text-encre md:text-[46px]">{titre}</h2>
      {texte && <p className="mt-4 text-[17px] leading-relaxed text-encre2">{texte}</p>}
    </div>
  )
}

/* ---------- Écrans dessinés en code (repli quand il n'y a pas d'image) ---------- */

function Telephone({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-[46px] bg-[#15151c] p-[10px] shadow-[0_40px_80px_-30px_rgba(21,21,28,0.55)]", className)}>
      <div className="relative h-full overflow-hidden rounded-[37px] bg-white">
        <span className="absolute top-2.5 left-1/2 z-10 h-[22px] w-[86px] -translate-x-1/2 rounded-full bg-[#15151c]" />
        {children}
      </div>
    </div>
  )
}

const ARTICLES_DEMO = [
  { source: "BEAC", titre: "Communiqué du Comité de politique monétaire", officiel: true, fond: "bg-pri12" },
  { source: "MINFI", titre: "Note de conjoncture économique du trimestre", officiel: true, fond: "bg-sarc25" },
  { source: "Presse", titre: "Port de Kribi : le trafic des conteneurs en hausse", officiel: false, fond: "bg-peche25" },
]

function EcranFil() {
  return (
    <div className="flex h-full flex-col px-4 pt-12 text-encre">
      <div className="flex items-center justify-between">
        <span className="text-[15px] font-semibold">
          Sentinelle<span className="font-light">237</span>
        </span>
        <span className="flex size-8 items-center justify-center rounded-full bg-champ">
          <Bell className="size-4" />
        </span>
      </div>
      <div className="mt-4 flex gap-4 border-b border-ligne text-[13px]">
        <span className="border-b-2 border-pri pb-2 font-semibold text-pri">Pour toi</span>
        <span className="text-encre3">Ma zone</span>
        <span className="text-encre3">Suivis</span>
      </div>
      <div className="mt-3 rounded-[18px] bg-pri p-4 text-white">
        <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold">Officiel · PDF</span>
        <p className="mt-6 text-[15px] leading-snug font-semibold">Journal officiel : nouveaux textes publiés</p>
        <p className="mt-2 text-[11px] text-white/75">Présidence de la République · ce matin</p>
      </div>
      <div className="mt-3 flex flex-col gap-2">
        {ARTICLES_DEMO.map((a) => (
          <div key={a.titre} className={cn("rounded-[14px] p-3", a.fond)}>
            <div className="flex items-center gap-1.5 text-[10px] text-encre2">
              {a.source}
              {a.officiel && <span className="rounded-full bg-white px-1.5 font-semibold text-pri">Officiel</span>}
            </div>
            <p className="mt-1 text-[12px] leading-snug font-semibold">{a.titre}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Aperçu de note : le titre en Tangerine, comme la typographie par défaut des documents. */
function ApercuNote({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-[16px] bg-white p-4 shadow-[0_10px_30px_-12px_rgba(21,21,28,0.25)] ring-1 ring-ligne", className)}>
      <p className="text-[11px] text-encre3">Note de synthèse · Économie</p>
      <p className="mt-1 font-['Tangerine'] text-[34px] leading-none font-bold text-encre">Le point du matin</p>
      <div className="mt-3 space-y-1.5">
        <span className="block h-1.5 w-full rounded bg-groupe" />
        <span className="block h-1.5 w-[92%] rounded bg-groupe" />
        <span className="block h-1.5 w-[70%] rounded bg-groupe" />
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-[10px] text-encre2">
        <span className="rounded bg-pri12 px-1.5 py-0.5 font-semibold text-pri">[1] BEAC</span>
        <span className="rounded bg-pri12 px-1.5 py-0.5 font-semibold text-pri">[2] MINFI</span>
      </div>
      <div className="mt-3 flex gap-2">
        <span className="flex-1 rounded-full bg-encre py-1.5 text-center text-[11px] font-semibold text-white">Word</span>
        <span className="flex-1 rounded-full bg-groupe py-1.5 text-center text-[11px] font-semibold text-encre">PDF</span>
      </div>
    </div>
  )
}

/* ---------- Sections ---------- */

const LIENS = [
  { href: "#fonctionnalites", label: "Fonctionnalités" },
  { href: "#plateforme", label: "Cauri IA" },
  { href: "#pour-qui", label: "Pour qui" },
  ...(AFFICHER_TARIFS ? [{ href: "#tarifs", label: "Tarifs" }] : []),
]

function Navigation() {
  const [ouvert, setOuvert] = useState(false)
  return (
    <header className="sticky top-0 z-40 border-b border-transparent bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-[1200px] items-center gap-6 px-5 md:px-8">
        <Link to="/" aria-label="Sentinelle237, accueil">
          <Marque />
        </Link>
        <nav className="mx-auto hidden items-center gap-8 text-[15px] text-encre2 lg:flex">
          {LIENS.map((l) => (
            <a key={l.href} href={l.href} className="transition-colors hover:text-encre">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Link to="/login" className="hidden px-3 text-[15px] font-medium text-encre sm:block">
            Se connecter
          </Link>
          <BoutonFleche to="/signup" ton="encre" className="min-h-11 pl-4 text-[14px]">
            Essai gratuit
          </BoutonFleche>
          <button
            type="button"
            aria-label={ouvert ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={ouvert}
            onClick={() => setOuvert((o) => !o)}
            className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-champ lg:hidden"
          >
            {ouvert ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {ouvert && (
        <nav className="border-t border-ligne bg-white px-5 py-3 lg:hidden">
          {[...LIENS, { href: "/login", label: "Se connecter" }].map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOuvert(false)} className="block py-3 text-[17px] text-encre">
              {l.label}
            </a>
          ))}
        </nav>
      )}
    </header>
  )
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 pt-10 pb-16 md:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-16 lg:pb-24">
        <div>
          <Pastille>Veille économique · Cameroun et CEMAC</Pastille>
          <h1 className="mt-5 text-[42px] leading-[1.05] font-medium tracking-[-0.03em] text-encre md:text-[64px]">
            L’information économique qui compte, chaque matin
          </h1>
          <p className="mt-5 max-w-[500px] text-[18px] leading-relaxed text-encre2">
            Presse, journaux officiels, régulateurs : Sentinelle237 suit vos sources, et Cauri IA en tire des notes
            sourcées, livrées dans le format de votre organisation.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <BoutonFleche to="/signup">Commencer l’essai gratuit</BoutonFleche>
            <Link to="/login" className="px-2 text-[15px] font-semibold text-encre underline-offset-4 hover:underline">
              J’ai déjà un compte
            </Link>
          </div>
          <div className="mt-12 flex items-center gap-4">
            <div className="flex -space-x-2">
              {[
                ["BEAC", "bg-pri text-white"],
                ["MINFI", "bg-peche text-encre"],
                ["CEMAC", "bg-sarc text-encre"],
              ].map(([t, c]) => (
                <span
                  key={t}
                  className={cn("flex size-11 items-center justify-center rounded-full text-[9px] font-bold ring-3 ring-white", c)}
                >
                  {t}
                </span>
              ))}
            </div>
            <p className="text-[14px] leading-snug text-encre2">
              <strong className="block text-[17px] font-semibold text-encre">14 jours offerts</strong>
              Sans carte bancaire. Le fil reste gratuit ensuite.
            </p>
          </div>
        </div>

        <div className="relative mx-auto h-[470px] w-full max-w-[480px] md:h-[600px]">
          <Visuel src={IMAGES.hero} alt="L’application Sentinelle237 sur un téléphone" className="h-full w-full object-contain">
            <span aria-hidden className="absolute top-6 right-2 size-[230px] rounded-full bg-peche/70 md:size-[280px]" />
            <span aria-hidden className="absolute bottom-10 left-0 size-[170px] rounded-full bg-sarc/70" />
            <span aria-hidden className="absolute top-[42%] left-[38%] size-[120px] rounded-full bg-pri25" />
            <Telephone className="absolute top-2 left-1/2 h-[450px] w-[225px] -translate-x-1/2 rotate-[8deg] md:h-[570px] md:w-[284px]">
              <Visuel src={IMAGES.ecranFil} alt="Le fil Pour toi de Sentinelle237" className="h-full w-full object-cover object-top pt-10">
                <EcranFil />
              </Visuel>
            </Telephone>
            <ApercuNote className="absolute bottom-2 left-0 w-[200px] -rotate-[4deg] md:bottom-6 md:w-[220px]" />
          </Visuel>
        </div>
      </div>
    </section>
  )
}

const SOURCES = ["Présidence de la République", "BEAC", "COBAC", "CEMAC", "MINFI", "DGI"]

function BandeauSources() {
  return (
    <section className="mx-auto max-w-[1200px] px-5 pb-20 text-center md:px-8">
      <p className="text-[15px] text-encre2">Parmi les sources officielles suivies chaque jour</p>
      <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
        {SOURCES.map((s) => (
          <li key={s} className="text-[20px] font-semibold tracking-[-0.01em] text-encre3">
            {s}
          </li>
        ))}
      </ul>
    </section>
  )
}

function CarteFonction({ titre, texte, children, icone }: { titre: string; texte: string; children?: ReactNode; icone?: ReactNode }) {
  return (
    <article className="flex flex-col rounded-[20px] bg-white p-5 ring-1 ring-ligne">
      {children && <div className="flex h-[190px] items-center justify-center rounded-[14px] bg-groupe p-4">{children}</div>}
      {icone && <span className="flex size-11 items-center justify-center rounded-[12px] bg-pri12 text-pri">{icone}</span>}
      <h3 className={cn("text-[18px] font-semibold text-encre", children ? "mt-5" : "mt-6")}>{titre}</h3>
      <p className="mt-2 text-[15px] leading-relaxed text-encre2">{texte}</p>
    </article>
  )
}

function Fonctionnalites() {
  return (
    <section id="fonctionnalites" className="mx-auto max-w-[1200px] scroll-mt-20 px-5 py-16 md:px-8">
      <TitreSection
        centre
        pastille="Fonctionnalités"
        titre="Tous les outils de la veille, au même endroit"
        texte="De la source au document prêt à transmettre : suivre, lire, résumer et partager sans changer d’outil."
      />
      <div className="mt-12 grid gap-4 rounded-[28px] bg-groupe p-3 md:grid-cols-2 md:p-4 lg:grid-cols-3">
        <CarteFonction titre="Un fil qui vous ressemble" texte="« Pour toi » classe les articles selon vos lectures. « Ma zone » montre ce qui se passe dans votre région.">
          <div className="w-full max-w-[240px] space-y-2">
            <div className="flex gap-3 text-[12px]">
              <span className="font-semibold text-pri">Pour toi</span>
              <span className="text-encre3">Ma zone</span>
              <span className="text-encre3">Tendances</span>
            </div>
            {ARTICLES_DEMO.slice(1).map((a) => (
              <div key={a.titre} className="rounded-[10px] bg-white p-2.5 text-[11px] leading-snug font-semibold text-encre">
                <span className="block text-[10px] font-normal text-encre3">{a.source}</span>
                {a.titre}
              </div>
            ))}
          </div>
        </CarteFonction>
        <CarteFonction titre="Les textes officiels, dès leur sortie" texte="Journal officiel, BEAC, COBAC, MINFI, CEMAC : chaque nouveau texte arrive dans le fil, PDF compris, avec le lien vers l’original.">
          <div className="w-full max-w-[240px] rounded-[12px] bg-white p-3">
            <div className="flex gap-1.5">
              <span className="rounded-full bg-pri px-2 py-0.5 text-[10px] font-semibold text-white">Officiel</span>
              <span className="rounded-full bg-groupe px-2 py-0.5 text-[10px] font-semibold text-encre2">PDF</span>
            </div>
            <p className="mt-2 text-[12px] leading-snug font-semibold text-encre">Instruction COBAC relative au contrôle interne</p>
            <p className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-pri">
              <FileText className="size-3.5" /> Ouvrir le texte original
            </p>
          </div>
        </CarteFonction>
        <CarteFonction titre="Des notes rédigées par Cauri IA" texte="Synthèse, veille, revue de presse ou alerte : chaque fait renvoie à sa source, en Word et en PDF.">
          <div className="w-full max-w-[240px]">
            <div className="flex flex-wrap gap-1.5">
              {["Synthèse", "Veille", "Revue", "Alerte"].map((t, i) => (
                <span
                  key={t}
                  className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", i === 0 ? "bg-pri text-white" : "bg-white text-encre")}
                >
                  {t}
                </span>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2 rounded-[12px] bg-white p-3 text-[12px]">
              <Sparkles className="size-4 text-pri" />
              <span className="font-semibold text-encre">Note de synthèse prête</span>
              <Check className="ml-auto size-4 text-[#2f7d6d]" />
            </div>
          </div>
        </CarteFonction>
        <CarteFonction
          icone={<PenLine className="size-5" />}
          titre="Votre papier à en-tête"
          texte="Les notes et revues reprennent l’en-tête, le logo et le pied de page de votre modèle Word ou PDF, rien d’autre."
        />
        <CarteFonction
          icone={<Newspaper className="size-5" />}
          titre="La revue de presse par secteur"
          texte="Économie, énergie, politique, technologie : choisissez les catégories, la revue arrive rangée par rubrique."
        />
        <CarteFonction
          icone={<ShieldCheck className="size-5" />}
          titre="Une IA qui reste au Cameroun"
          texte="Cauri IA tourne sur le serveur de Sentinelle237. Vos sources et vos notes ne passent par aucun service d’IA externe."
        />
      </div>
    </section>
  )
}

const VOLETS = [
  {
    titre: "Le fil et Ma zone",
    texte: "Les articles classés pour vous, et l’actualité de votre région.",
  },
  {
    titre: "Sources officielles",
    texte: "Chaque nouveau texte d’un régulateur ou d’un ministère, avec son PDF.",
  },
  {
    titre: "Cauri IA",
    texte: "Des notes sourcées [n], rédigées à partir de vos propres sources.",
  },
  {
    titre: "Revues de presse",
    texte: "Rangées par catégorie, en Word et en PDF, sur votre papier à en-tête.",
  },
  {
    titre: "Aide et support",
    texte: "Une équipe à Yaoundé vous répond directement dans l’application.",
  },
]

function Plateforme() {
  const [actif, setActif] = useState(2)
  return (
    <section id="plateforme" className="mx-auto max-w-[1200px] scroll-mt-20 px-5 py-16 md:px-8">
      <div className="grid items-end gap-6 lg:grid-cols-[1.4fr_1fr]">
        <TitreSection pastille="Plateforme" titre={<>Une seule plateforme pour toute votre veille</>} />
        <p className="text-[17px] leading-relaxed text-encre2 lg:pb-2">
          Sources, lecture, notes et documents restent ensemble : votre équipe sait toujours d’où vient une information.
        </p>
      </div>

      <div className="mt-12 grid gap-6 lg:grid-cols-[300px_1fr]">
        <ul className="flex flex-col">
          {VOLETS.map((v, i) => (
            <li key={v.titre} className="border-b border-ligne">
              <button
                type="button"
                onClick={() => setActif(i)}
                aria-pressed={actif === i}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between py-5 text-left text-[17px] transition-colors",
                  actif === i ? "font-semibold text-encre" : "text-encre2 hover:text-encre"
                )}
              >
                {v.titre}
                {actif === i && (
                  <span className="flex size-9 items-center justify-center rounded-full bg-pri text-white">
                    <ArrowRight className="size-4" />
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>

        <div className="grid gap-4">
          <div className="relative h-[320px] overflow-hidden rounded-[24px] bg-pri md:h-[360px]">
            <Visuel src={IMAGES.plateforme} alt="Une analyste consulte Sentinelle237" className="h-full w-full object-cover">
              <span aria-hidden className="absolute -top-20 -right-16 size-[300px] rounded-full bg-[#5a5ab2]" />
              <span aria-hidden className="absolute -bottom-24 left-[30%] size-[260px] rounded-full bg-[#3f3f8f]" />
              <ApercuNote className="absolute top-8 right-8 hidden w-[230px] rotate-[3deg] md:block" />
            </Visuel>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-6 pt-20 text-white">
              <p className="text-[20px] font-semibold">{VOLETS[actif].titre}</p>
              <p className="mt-1 max-w-[420px] text-[15px] text-white/85">{VOLETS[actif].texte}</p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[20px] p-5 ring-1 ring-ligne">
              <h3 className="text-[17px] font-semibold text-encre">Ce que Sentinelle237 suit</h3>
              <p className="mt-1 text-[14px] text-encre2">Des sources choisies et vérifiées par l’IE237.</p>
              <ul className="mt-4 space-y-2.5 text-[14px] text-encre">
                {[
                  ["Textes officiels et régulateurs", "bg-pri"],
                  ["Presse camerounaise", "bg-peche"],
                  ["Appels d’offres publics", "bg-sarc"],
                  ["Communiqués d’entreprises publiques", "bg-pri50"],
                ].map(([t, c]) => (
                  <li key={t} className="flex items-center gap-2.5">
                    <span className={cn("size-2.5 rounded-full", c)} />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-[20px] p-5 ring-1 ring-ligne">
              <h3 className="text-[17px] font-semibold text-encre">Vos documents, votre style</h3>
              <p className="mt-1 text-[14px] text-encre2">Titres en Tangerine par défaut, ou la police de votre choix.</p>
              <div className="mt-4 flex items-end gap-4">
                <span className="font-['Tangerine'] text-[44px] leading-none font-bold text-encre">Aa</span>
                <span className="font-['EB_Garamond'] text-[32px] leading-none text-encre">Aa</span>
                <span className="text-[30px] leading-none font-medium text-encre">Aa</span>
                <span className="ml-auto rounded-full bg-pri12 px-3 py-1 text-[12px] font-semibold text-pri">Word · PDF</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function APropos() {
  return (
    <section className="bg-groupe/60 py-20">
      <div className="mx-auto max-w-[1200px] px-5 md:px-8">
        <div className="mx-auto max-w-[860px] text-center">
          <Pastille>À propos</Pastille>
          <p className="mt-5 text-[24px] leading-snug font-medium tracking-[-0.01em] text-encre md:text-[32px]">
            Dix onglets ouverts, des PDF officiels introuvables, une revue de presse refaite à la main chaque matin.{" "}
            <span className="text-encre3">Nous avons construit l’outil qui manquait aux équipes de veille.</span>
          </p>
        </div>

        <div className="relative mt-14 grid overflow-hidden rounded-[28px] bg-white ring-1 ring-ligne lg:grid-cols-[1fr_1fr]">
          <div className="p-8 md:p-12">
            <h3 className="text-[26px] leading-tight font-medium text-encre">Conçu à Yaoundé, pour l’Afrique centrale</h3>
            <p className="mt-4 max-w-[420px] text-[16px] leading-relaxed text-encre2">
              Sentinelle237 est édité par le Think-Do Tank Intelligence Économique 237. Les sources sont choisies et vérifiées
              par notre équipe, et Cauri IA fonctionne sur notre propre serveur.
            </p>
            <BoutonFleche to="/signup" ton="encre" className="mt-8">
              Créer un compte
            </BoutonFleche>
          </div>
          <div className="relative min-h-[340px] bg-peche25">
            <Visuel src={IMAGES.equipe} alt="L’équipe Sentinelle237" className="absolute right-6 bottom-0 h-[95%] object-contain">
              <span aria-hidden className="absolute -right-10 -bottom-16 size-[320px] rounded-full bg-peche" />
              <span aria-hidden className="absolute top-10 right-[38%] size-[110px] rounded-full bg-sarc" />
              <img src="/icons/logo-mark.png" alt="" className="absolute right-[14%] bottom-[22%] h-28 opacity-90" />
            </Visuel>
            <div className="absolute top-8 left-6 w-[230px] rounded-[16px] bg-white p-4 shadow-[0_10px_30px_-12px_rgba(21,21,28,0.25)]">
              <p className="flex items-center gap-2 text-[12px] text-encre2">
                <Landmark className="size-4 text-pri" /> Nouveau texte officiel
              </p>
              <p className="mt-1.5 text-[14px] leading-snug font-semibold text-encre">COBAC : instruction publiée ce matin</p>
            </div>
            <div className="absolute bottom-8 left-10 flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[13px] font-semibold text-encre shadow-[0_10px_30px_-12px_rgba(21,21,28,0.25)]">
              <Sparkles className="size-4 text-pri" /> Note prête · Word et PDF
            </div>
          </div>
        </div>

        <div className="mt-16 text-center">
          <h3 className="text-[20px] font-semibold text-encre">Sentinelle237 en quelques chiffres</h3>
          <dl className="mt-8 grid grid-cols-2 gap-8 md:grid-cols-4">
            {[
              ["14", "jours d’essai complet offerts"],
              ["4", "types de notes Cauri IA"],
              ["2", "formats pour chaque document : Word et PDF"],
              ["0", "service d’IA externe"],
            ].map(([v, l]) => (
              <div key={l} className="text-left md:text-center">
                <dt className="text-[40px] leading-none font-light tracking-[-0.02em] text-encre md:text-[52px]">{v}</dt>
                <dd className="mt-2 text-[14px] text-encre2">{l}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}

const PUBLICS = [
  {
    icone: <Building2 className="size-5" />,
    titre: "Entreprises",
    texte: "Anticiper un changement de règle, repérer un appel d’offres, suivre un secteur.",
    points: ["Alertes sur les textes officiels", "Appels d’offres publics", "Notes de veille sectorielle"],
  },
  {
    icone: <Landmark className="size-5" />,
    titre: "Institutions",
    texte: "Une revue de presse quotidienne dans le format maison, prête à transmettre.",
    points: ["Revue par catégorie", "Votre papier à en-tête", "Word et PDF"],
  },
  {
    icone: <Newspaper className="size-5" />,
    titre: "Chercheurs et journalistes",
    texte: "Retrouver un texte officiel, le lire en entier et le citer correctement.",
    points: ["Texte intégral des PDF", "Lien vers l’original", "Citations [n] dans les notes"],
  },
]

function PourQui() {
  return (
    <section id="pour-qui" className="mx-auto max-w-[1200px] scroll-mt-20 px-5 py-20 md:px-8">
      <TitreSection pastille="Pour qui" titre={<>Pour celles et ceux qui doivent savoir avant les autres</>} />
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {PUBLICS.map((p) => (
          <article key={p.titre} className="flex flex-col rounded-[20px] p-6 ring-1 ring-ligne">
            <span className="flex size-11 items-center justify-center rounded-[12px] bg-pri12 text-pri">{p.icone}</span>
            <h3 className="mt-5 text-[20px] font-semibold text-encre">{p.titre}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-encre2">{p.texte}</p>
            <ul className="mt-5 space-y-2 border-t border-ligne pt-5 text-[14px] text-encre">
              {p.points.map((pt) => (
                <li key={pt} className="flex items-center gap-2">
                  <Check className="size-4 text-pri" /> {pt}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  )
}

function Tarifs() {
  const [annuel, setAnnuel] = useState(false)
  const offres = [
    {
      nom: "Découverte",
      etiquette: "Pour lire",
      prix: "Gratuit",
      unite: "",
      texte: "Le fil et vos sources, sans limite de durée.",
      points: ["Fil Pour toi et Ma zone", "Sources officielles et presse", "Ajout de vos propres sources", "Relecture de vos anciennes notes"],
      bouton: "Créer un compte",
      mis: false,
    },
    {
      nom: "Essai complet",
      etiquette: "Pour commencer",
      prix: "14 jours",
      unite: "offerts",
      texte: "Tout Sentinelle237, sans carte bancaire.",
      points: ["Tout Découverte", "Notes Cauri IA, 4 types", "Revues de presse Word et PDF", "Votre papier à en-tête", "Choix de la typographie"],
      bouton: "Commencer l’essai",
      mis: true,
    },
    {
      nom: "Organisation",
      etiquette: "5 utilisateurs",
      prix: `${annuel ? PRIX.an : PRIX.mois} FCFA`,
      unite: annuel ? "/an" : "/mois",
      texte: annuel ? "Deux mois offerts par rapport au mensuel." : "Pour une équipe de veille ou une direction.",
      points: ["Tout l’essai complet, sans limite de durée", "5 comptes utilisateurs", "Devis en FCFA"],
      bouton: "Commencer par l’essai",
      mis: false,
    },
  ]
  return (
    <section id="tarifs" className="mx-auto max-w-[1200px] scroll-mt-20 px-5 py-20 md:px-8">
      <TitreSection centre pastille="Tarifs" titre="Une offre simple, en FCFA" />
      <div className="mt-6 flex items-center justify-center gap-3 text-[15px]">
        <span className={cn(!annuel ? "font-semibold text-encre" : "text-encre2")}>Mensuel</span>
        <button
          type="button"
          role="switch"
          aria-checked={annuel}
          aria-label="Afficher le prix annuel"
          onClick={() => setAnnuel((a) => !a)}
          className={cn("relative h-7 w-12 cursor-pointer rounded-full transition-colors", annuel ? "bg-pri" : "bg-ligne")}
        >
          <span className={cn("absolute top-1 size-5 rounded-full bg-white transition-all", annuel ? "left-6" : "left-1")} />
        </button>
        <span className={cn(annuel ? "font-semibold text-encre" : "text-encre2")}>Annuel</span>
      </div>

      <div className="mt-12 grid gap-4 lg:grid-cols-3">
        {offres.map((o) => (
          <article key={o.nom} className={cn("flex flex-col rounded-[24px] p-6", o.mis ? "bg-encre text-white" : "bg-white ring-1 ring-ligne")}>
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-semibold">{o.nom}</h3>
              <Pastille sombre={o.mis}>{o.etiquette}</Pastille>
            </div>
            <p className="mt-6 flex items-baseline gap-1.5">
              <span className="text-[38px] leading-none font-medium tracking-[-0.02em]">{o.prix}</span>
              <span className={cn("text-[15px]", o.mis ? "text-white/70" : "text-encre2")}>{o.unite}</span>
            </p>
            <p className={cn("mt-3 text-[15px]", o.mis ? "text-white/75" : "text-encre2")}>{o.texte}</p>
            <ul className={cn("mt-6 flex-1 space-y-3 border-t pt-6 text-[15px]", o.mis ? "border-white/15" : "border-ligne")}>
              {o.points.map((p) => (
                <li key={p} className="flex items-start gap-2.5">
                  <Check className={cn("mt-0.5 size-4 shrink-0", o.mis ? "text-peche" : "text-pri")} /> {p}
                </li>
              ))}
            </ul>
            <BoutonFleche to="/signup" ton={o.mis ? "pri" : "clair"} className="mt-8 justify-between">
              {o.bouton}
            </BoutonFleche>
          </article>
        ))}
      </div>
    </section>
  )
}

function AppelFinal() {
  return (
    <section className="mx-auto max-w-[1200px] px-5 pb-20 md:px-8">
      <div className="relative grid items-center overflow-hidden rounded-[28px] bg-pri12 lg:grid-cols-2">
        <div className="relative h-[380px] md:h-[440px]">
          <span aria-hidden className="absolute -bottom-24 -left-10 size-[340px] rounded-full bg-pri25" />
          <Telephone className="absolute top-12 left-1/2 h-[520px] w-[260px] -translate-x-1/2 -rotate-[6deg]">
            <Visuel src={IMAGES.ecranFinal} alt="Cauri IA dans l’application" className="h-full w-full object-cover object-top pt-10">
              <EcranFil />
            </Visuel>
          </Telephone>
        </div>
        <div className="px-8 pb-12 md:px-12 lg:py-16">
          <h2 className="text-[32px] leading-[1.1] font-medium tracking-[-0.02em] text-encre md:text-[40px]">
            Prêt à ne plus rien rater ?
          </h2>
          <p className="mt-4 max-w-[420px] text-[17px] leading-relaxed text-encre2">
            Créez votre compte en deux minutes. L’application s’installe depuis le navigateur, sur téléphone comme sur
            ordinateur.
          </p>
          <BoutonFleche to="/signup" ton="encre" className="mt-8">
            Commencer l’essai gratuit
          </BoutonFleche>
        </div>
      </div>
    </section>
  )
}

function PiedDePage() {
  const colonnes = [
    {
      titre: "Produit",
      liens: [
        { label: "Fonctionnalités", href: "#fonctionnalites" },
        { label: "Cauri IA", href: "#plateforme" },
        ...(AFFICHER_TARIFS ? [{ label: "Tarifs", href: "#tarifs" }] : []),
      ],
    },
    {
      titre: "Compte",
      liens: [
        { label: "Se connecter", href: "/login" },
        { label: "Créer un compte", href: "/signup" },
        { label: "Mot de passe oublié", href: "/mot-de-passe-oublie" },
      ],
    },
  ]
  return (
    <footer className="bg-[#15151c] text-white">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-16 md:grid-cols-[1.5fr_1fr_1fr_1.2fr] md:px-8">
        <div>
          <Marque inverse />
          <p className="mt-4 max-w-[300px] text-[15px] leading-relaxed text-white/65">
            La veille économique du Cameroun et de la CEMAC, avec des notes sourcées dans votre format.
          </p>
        </div>
        {colonnes.map((c) => (
          <div key={c.titre}>
            <h3 className="text-[15px] font-semibold">{c.titre}</h3>
            <ul className="mt-4 space-y-3 text-[15px] text-white/65">
              {c.liens.map((l) => (
                <li key={l.label}>
                  {l.href.startsWith("#") ? (
                    <a href={l.href} className="hover:text-white">
                      {l.label}
                    </a>
                  ) : (
                    <Link to={l.href} className="hover:text-white">
                      {l.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div>
          <h3 className="text-[15px] font-semibold">Éditeur</h3>
          <p className="mt-4 text-[15px] leading-relaxed text-white/65">
            Think-Do Tank Intelligence Économique 237
            <br />
            Yaoundé, Cameroun
          </p>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-[1200px] px-5 py-6 text-[13px] text-white/50 md:px-8">
          © {new Date().getFullYear()} Think-Do Tank Intelligence Économique 237
        </p>
      </div>
    </footer>
  )
}

/** Page publique de présentation : affichée aux visiteurs non connectés sur « / », et toujours sur « /presentation ». */
export default function Landing() {
  // La landing reste en thème clair, même si le visiteur avait choisi le mode nuit dans l'app
  useEffect(() => {
    const racine = document.documentElement
    const sombre = racine.classList.contains("v2-dark")
    racine.classList.remove("v2-dark")
    const titre = document.title
    document.title = "Sentinelle237 · Veille économique du Cameroun et de la CEMAC"
    return () => {
      if (sombre) racine.classList.add("v2-dark")
      document.title = titre
    }
  }, [])

  return (
    <div className="min-h-svh bg-white font-sans text-encre">
      <Navigation />
      <main>
        <Hero />
        <BandeauSources />
        <Fonctionnalites />
        <Plateforme />
        <APropos />
        <PourQui />
        {AFFICHER_TARIFS && <Tarifs />}
        <AppelFinal />
      </main>
      <PiedDePage />
    </div>
  )
}
