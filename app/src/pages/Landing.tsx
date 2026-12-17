import { useEffect, useState, type CSSProperties, type ReactNode } from "react"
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
  X,
} from "lucide-react"
import { Marque } from "@/components/v3/ui"
import OrbiteSources from "@/components/ui/orbite-sources"
import { cn } from "@/lib/utils"

/**
 * Images de la landing.
 *
 * Pour remplacer une image, dépose un fichier portant exactement ce nom dans `app/public/landing/`.
 * Tant que le fichier n'existe pas, la page affiche l'illustration de repli : rien ne casse.
 * Les photos détourées (PNG transparent) dépassent un peu du cadre par le haut.
 */
const IMAGES = {
  /** Capture de l'app sur ordinateur, dans la fenêtre du hero (2880 × 1800 conseillé). */
  bureau: "/landing/ecran-bureau.webp",
  /** Capture de l'accueil sur téléphone (780 × 1688), dans les téléphones. */
  accueil: "/landing/ecran-accueil.webp",
  /** Photo de la section « À propos », collée au bord droit de la page, sans cadre. Pexels, Mikhail Nilov. */
  aPropos: "/landing/a-propos.webp",
  /** Bandeau pleine largeur de la section « Pour qui ». Pexels, Edmond Dantès. */
  pourQui: "/landing/pour-qui.webp",
}

/** Section Tarifs et lien « Tarifs » du menu : masqués tant que la tarification n'est pas arrêtée. Passer à true pour les afficher. */
const AFFICHER_TARIFS = true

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

/**
 * Cadre dont le contenu dépasse par le haut : le bas et les côtés restent coupés aux coins arrondis,
 * le haut est libre sur `debord` pixels.
 */
function CadreDebordant({ className, debord = 96, children }: { className?: string; debord?: number; children: ReactNode }) {
  const style: CSSProperties = { clipPath: `inset(-${debord}px 0 0 0 round 0 0 28px 28px)` }
  return (
    <div className={cn("relative rounded-[28px]", className)} style={style}>
      {children}
    </div>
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

/** Bouton pilule indigo, la flèche dans un rond blanc. */
function BoutonFleche({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
  return (
    <Link
      to={to}
      className={cn(
        "inline-flex min-h-12 items-center gap-3 rounded-full bg-pri py-1.5 pr-1.5 pl-5 text-[15px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-[#5a5ab2]",
        className
      )}
    >
      {children}
      <span className="flex size-9 items-center justify-center rounded-full bg-white text-pri">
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

/* ---------- Appareils ---------- */

function Telephone({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-[46px] bg-[#15151c] p-[10px]", className)}>
      <div className="relative h-full overflow-hidden rounded-[37px] bg-white">
        <span className="absolute top-2.5 left-1/2 z-10 h-[22px] w-[86px] -translate-x-1/2 rounded-full bg-[#15151c]" />
        {children}
      </div>
    </div>
  )
}

/** Écran de téléphone : la capture, décalée sous l'encoche ; repli dessiné si la capture manque. */
function EcranTelephone({ src, alt }: { src: string; alt: string }) {
  return (
    <Visuel src={src} alt={alt} className="h-full w-full object-cover object-top pt-10">
      <EcranFil />
    </Visuel>
  )
}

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
      </div>
      <div className="mt-3 rounded-[18px] bg-pri p-4 text-white">
        <p className="mt-6 text-[15px] leading-snug font-semibold">Journal officiel : nouveaux textes publiés</p>
      </div>
    </div>
  )
}

/** Fenêtre de navigateur avec la capture de l'app sur ordinateur. */
function FenetreBureau({ className }: { className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-[18px] bg-white ring-1 ring-ligne", className)}>
      <div className="flex h-10 items-center gap-2 border-b border-ligne bg-groupe px-4">
        <span className="size-3 rounded-full bg-ligne" />
        <span className="size-3 rounded-full bg-ligne" />
        <span className="size-3 rounded-full bg-ligne" />
        <span className="mx-auto rounded-full bg-white px-4 py-1 text-[12px] text-encre3">sentinelle237.iecameroun.cm</span>
      </div>
      <Visuel src={IMAGES.bureau} alt="Le fil Pour toi de Sentinelle 237 sur ordinateur" className="block w-full">
        <div className="aspect-[16/10] bg-groupe" />
      </Visuel>
    </div>
  )
}

/* ---------- Sections ---------- */

const LIENS = [
  { href: "#sources", label: "Sources" },
  { href: "#fonctionnalites", label: "Fonctionnalités" },
  { href: "#plateforme", label: "Cauri IA" },
  { href: "#pour-qui", label: "Pour qui" },
  ...(AFFICHER_TARIFS ? [{ href: "#tarifs", label: "Tarifs" }] : []),
]

function Navigation() {
  const [ouvert, setOuvert] = useState(false)
  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-[1200px] items-center gap-6 px-5 md:px-8">
        <Link to="/" aria-label="Sentinelle 237, accueil">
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
          <BoutonFleche to="/signup" className="hidden min-h-11 pl-4 text-[14px] sm:inline-flex">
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
          {[...LIENS, { href: "/login", label: "Se connecter" }, { href: "/signup", label: "Essai gratuit" }].map((l) => (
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
    <section className="mx-auto max-w-[1200px] px-5 pt-12 pb-20 md:px-8 lg:pt-20">
      <div className="mx-auto max-w-[820px] text-center">
        <Pastille>La veille informationnelle du Cameroun, de la CEMAC et du reste du monde</Pastille>
        <h1 className="mt-5 text-[42px] leading-[1.05] font-medium tracking-[-0.03em] text-encre md:text-[68px]">
          L’information stratégique dispersée, rassemblée dans un seul fil
        </h1>
        <p className="mx-auto mt-5 max-w-[600px] text-[18px] leading-relaxed text-encre2">
          Presse, journaux officiels, régulateurs : Sentinelle 237 suit vos sources, et Cauri IA en tire des notes sourcées,
          livrées dans le format de votre organisation.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <BoutonFleche to="/signup">Commencer l’essai gratuit</BoutonFleche>
          <Link to="/login" className="px-2 text-[15px] font-semibold text-pri underline-offset-4 hover:underline">
            J’ai déjà un compte
          </Link>
        </div>
        <p className="mt-5 text-[14px] text-encre2">14 jours offerts pour découvrir toutes les fonctionnalités de Sentinelle 237, sans carte bancaire. Le fil reste gratuit ensuite.</p>
      </div>

      <div className="relative mx-auto mt-14 max-w-[1080px] lg:pr-16">
        <FenetreBureau />
        <Telephone className="absolute -right-2 -bottom-10 hidden h-[420px] w-[206px] md:block">
          <EcranTelephone src={IMAGES.accueil} alt="L’accueil de Sentinelle 237 sur téléphone" />
        </Telephone>
      </div>
    </section>
  )
}

function Sources() {
  return (
    <section id="sources" className="scroll-mt-20 pt-16">
      <div className="mx-auto max-w-[1200px] px-5 md:px-8">
        <TitreSection
          centre
          pastille="Sources"
          titre="Toutes vos sources, dans un seul fil"
          texte="Flux RSS, pages officielles sans RSS, PDF des régulateurs, appels d’offres, presse camerounaise : Sentinelle 237 les surveille et range chaque nouveauté dans votre fil."
        />
      </div>
      <div className="mt-10">
        <OrbiteSources />
      </div>
      <p className="mx-auto mt-4 max-w-[640px] px-5 text-center text-[12px] leading-relaxed text-encre3">
        Les logos appartiennent à leurs institutions. Ils désignent seulement les sources publiques suivies, sans
        partenariat ni approbation de leur part.
      </p>
    </section>
  )
}

function CarteFonction({ titre, texte, children, icone }: { titre: string; texte: string; children?: ReactNode; icone?: ReactNode }) {
  return (
    <article className="flex flex-col rounded-[20px] bg-groupe p-6">
      {children && <div className="flex h-[150px] items-center justify-center">{children}</div>}
      {icone && <span className="flex size-11 items-center justify-center rounded-[12px] bg-white text-pri">{icone}</span>}
      <h3 className={cn("text-[18px] font-semibold text-encre", children ? "mt-4" : "mt-6")}>{titre}</h3>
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
      <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <CarteFonction titre="Un fil qui vous ressemble" texte="« Pour toi » classe les articles selon vos lectures. « Ma zone » montre ce qui se passe dans votre région.">
          <div className="flex gap-2 text-[14px]">
            <span className="rounded-full bg-pri px-3.5 py-1.5 font-semibold text-white">Pour toi</span>
            <span className="rounded-full bg-white px-3.5 py-1.5 text-encre2">Ma zone</span>
            <span className="rounded-full bg-white px-3.5 py-1.5 text-encre2">Tendances</span>
          </div>
        </CarteFonction>
        <CarteFonction titre="Les textes officiels, dès leur sortie" texte="Journal officiel, BEAC, COBAC, MINFI, CEMAC : chaque nouveau texte arrive dans le fil, PDF compris, avec le lien vers l’original.">
          <div className="flex items-center gap-2 text-[14px]">
            <span className="rounded-full bg-pri px-3.5 py-1.5 font-semibold text-white">Officiel</span>
            <span className="flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 font-semibold text-encre">
              <FileText className="size-4 text-pri" /> PDF
            </span>
          </div>
        </CarteFonction>
        <CarteFonction titre="Des notes rédigées par Cauri IA" texte="Synthèse, veille, revue de presse ou alerte : chaque fait renvoie à sa source, en Word et en PDF.">
          <div className="text-center">
            <p className="font-['Tangerine'] text-[46px] leading-none font-bold text-encre">Le point du matin</p>
            <p className="mt-3 flex justify-center gap-1.5 text-[12px] font-semibold text-pri">
              <span className="rounded bg-white px-2 py-0.5">[1] BEAC</span>
              <span className="rounded bg-white px-2 py-0.5">[2] MINFI</span>
            </p>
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
          texte="Cauri IA tourne sur le serveur de Sentinelle 237. Vos sources et vos notes ne passent par aucun service d’IA externe."
        />
      </div>
    </section>
  )
}

const VOLETS = [
  { titre: "Le fil et Ma zone", texte: "Les articles classés pour vous, et l’actualité de votre région." },
  { titre: "Sources officielles", texte: "Chaque nouveau texte d’un régulateur ou d’un ministère, avec son PDF." },
  { titre: "Cauri IA", texte: "Des notes sourcées [n], rédigées à partir de vos propres sources." },
  { titre: "Revues de presse", texte: "Rangées par catégorie, en Word et en PDF, sur votre papier à en-tête." },
  { titre: "Aide et support", texte: "Une équipe à Yaoundé vous répond directement dans l’application." },
]

function Plateforme() {
  const [actif, setActif] = useState(2)
  return (
    <section id="plateforme" className="mx-auto max-w-[1200px] scroll-mt-20 px-5 py-16 md:px-8">
      <div className="grid items-end gap-6 lg:grid-cols-[1.4fr_1fr]">
        <TitreSection pastille="Plateforme" titre="Une seule plateforme pour toute votre veille" />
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
          <div className="flex min-h-[200px] flex-col justify-center rounded-[28px] bg-pri p-8 text-white md:min-h-[240px] md:p-10">
            <p className="text-[26px] font-semibold md:text-[30px]">{VOLETS[actif].titre}</p>
            <p className="mt-3 max-w-[520px] text-[17px] leading-relaxed text-white/85">{VOLETS[actif].texte}</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[20px] bg-groupe p-6">
              <h3 className="text-[17px] font-semibold text-encre">Ce que Sentinelle 237 suit</h3>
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
            <div className="rounded-[20px] bg-groupe p-6">
              <h3 className="text-[17px] font-semibold text-encre">Vos documents, votre style</h3>
              <p className="mt-1 text-[14px] text-encre2">Titres en Tangerine par défaut, ou la police de votre choix.</p>
              <div className="mt-4 flex items-end gap-4">
                <span className="font-['Tangerine'] text-[44px] leading-none font-bold text-encre">Aa</span>
                <span className="font-['EB_Garamond'] text-[32px] leading-none text-encre">Aa</span>
                <span className="text-[30px] leading-none font-medium text-encre">Aa</span>
                <span className="ml-auto text-[13px] font-semibold text-pri">Word · PDF</span>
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
    <section className="relative py-20 lg:min-h-[640px] lg:py-0">
      {/* Photo collée au bord droit de la page, sans cadre */}
      <div className="h-[380px] lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-1/2">
        <Visuel src={IMAGES.aPropos} alt="Un professionnel souriant dans une salle de réunion" className="h-full w-full object-cover object-[30%_center]">
          <span />
        </Visuel>
      </div>
      <div className="mx-auto max-w-[1200px] px-5 md:px-8">
        <div className="pt-12 lg:flex lg:min-h-[640px] lg:w-1/2 lg:flex-col lg:items-start lg:justify-center lg:py-20 lg:pt-20 lg:pr-14">
          <Pastille>À propos</Pastille>
          <p className="mt-5 text-[24px] leading-snug font-medium tracking-[-0.01em] text-encre md:text-[30px]">
            Dix onglets ouverts, des PDF officiels introuvables, une revue de presse refaite à la main chaque matin.{" "}
            <span className="text-encre3">Nous avons construit l’outil qui manquait aux équipes de veille.</span>
          </p>
          <p className="mt-6 text-[16px] leading-relaxed text-encre2">
            Sentinelle 237 est conçu à Yaoundé et édité par le Think-Do Tank Intelligence Économique 237. Les sources sont
            choisies et vérifiées par notre équipe, et Cauri IA fonctionne sur notre propre serveur.
          </p>
          <BoutonFleche to="/signup" className="mt-8 self-start">
            Créer un compte
          </BoutonFleche>
        </div>
      </div>
    </section>
  )
}

function Chiffres() {
  return (
    <section className="mx-auto max-w-[1200px] px-5 py-20 text-center md:px-8">
      <h3 className="text-[20px] font-semibold text-encre">Sentinelle 237 en quelques chiffres</h3>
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
    <section id="pour-qui" className="scroll-mt-20 py-20">
      <div className="mx-auto max-w-[1200px] px-5 md:px-8">
        <TitreSection pastille="Pour qui" titre={<>Pour celles et ceux qui doivent savoir avant les autres</>} />
      </div>
      <div className="mx-auto mt-12 grid max-w-[1200px] gap-4 px-5 md:grid-cols-3 md:px-8">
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
      texte: "Tout Sentinelle 237, sans carte bancaire.",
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
            <BoutonFleche to="/signup" className="mt-8 justify-between">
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
    <section className="mx-auto max-w-[1200px] px-5 pt-20 pb-20 md:px-8">
      <CadreDebordant className="grid items-center bg-pri12 lg:grid-cols-2" debord={120}>
        {/* Téléphone : sous le texte sur mobile (coupé par le bas de la carte), à gauche et qui dépasse en haut sur ordinateur */}
        <div className="relative order-2 h-[300px] md:h-[380px] lg:order-1">
          <Telephone className="absolute top-4 left-1/2 h-[460px] w-[224px] -translate-x-1/2 -rotate-[6deg] md:h-[540px] md:w-[262px] lg:-top-20">
            <EcranTelephone src={IMAGES.accueil} alt="L’accueil de Sentinelle 237 sur téléphone" />
          </Telephone>
        </div>
        <div className="order-1 px-6 pt-10 md:px-12 lg:order-2 lg:py-16">
          <h2 className="text-[32px] leading-[1.1] font-medium tracking-[-0.02em] text-encre md:text-[40px]">
            Prêt à ne plus rien rater ?
          </h2>
          <p className="mt-4 max-w-[420px] text-[17px] leading-relaxed text-encre2">
            Créez votre compte en deux minutes. L’application s’installe depuis le navigateur, sur téléphone comme sur
            ordinateur.
          </p>
          <BoutonFleche to="/signup" className="mt-8">
            Commencer l’essai gratuit
          </BoutonFleche>
        </div>
      </CadreDebordant>
    </section>
  )
}

function PiedDePage() {
  const colonnes = [
    {
      titre: "Produit",
      liens: [
        { label: "Sources", href: "#sources" },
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
    <footer className="bg-pri text-white">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-16 md:grid-cols-[1.5fr_1fr_1fr_1.2fr] md:px-8">
        <div>
          <Marque inverse />
          <p className="mt-4 max-w-[300px] text-[15px] leading-relaxed text-white/80">
            La veille informationnelle du Cameroun, de la CEMAC et du reste du monde, avec des notes sourcées dans votre format.
          </p>
        </div>
        {colonnes.map((c) => (
          <div key={c.titre}>
            <h3 className="text-[15px] font-semibold">{c.titre}</h3>
            <ul className="mt-4 space-y-3 text-[15px] text-white/80">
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
          <p className="mt-4 text-[15px] leading-relaxed text-white/80">
            Think-Do Tank Intelligence Économique 237
            <br />
            Yaoundé, Cameroun
          </p>
        </div>
      </div>
      <div className="border-t border-white/15">
        <p className="mx-auto max-w-[1200px] px-5 py-6 text-[13px] text-white/70 md:px-8">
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
    document.title = "Sentinelle 237 · Veille informationnelle du Cameroun, de la CEMAC et du reste du monde"
    return () => {
      if (sombre) racine.classList.add("v2-dark")
      document.title = titre
    }
  }, [])

  return (
    <div className="min-h-svh overflow-x-clip bg-white font-sans text-encre">
      <Navigation />
      <main>
        <Hero />
        <Sources />
        <Fonctionnalites />
        <Plateforme />
        <APropos />
        <Chiffres />
        <PourQui />
        {AFFICHER_TARIFS && <Tarifs />}
        <AppelFinal />
      </main>
      <PiedDePage />
    </div>
  )
}
