import { Prisma, DdConfiance, DdEntiteType, DdRisque, type DdEntite } from "@prisma/client";
import { db } from "../config/db";
import { HttpException } from "../utils/HttpExceptions";
import { normalizeText, SQL_ACCENTS_FROM, SQL_ACCENTS_TO } from "../utils/keywordSearch";
import { OpenSanctionsService, type OsEntity } from "./OpenSanctionsService";
import { OpenCorporatesService, type OcCompany, type OcOfficer } from "./OpenCorporatesService";
import type {
  CreateEntiteInput,
  CreateInvestigationInput,
  CreateLienInput,
  ImporterCandidatInput,
  PositionsInput,
  UpdateEntiteInput,
  UpdateInvestigationInput,
  UpdateLienInput,
} from "../validations/DueDiligenceValidations";

const MAX_ENTITES = 800;
const MAX_ARTICLES_VEILLE = 15;

const openSanctions = new OpenSanctionsService();
const openCorporates = new OpenCorporatesService();

export type Candidat = {
  id: string;
  label: string;
  type: DdEntiteType;
  score?: number;
  details: string[];
  risques: string[];
  url?: string;
};

type Attributs = Record<string, string>;

/* ------------------------------------------------------------------ */
/* OpenSanctions : correspondances de types et de risques               */
/* ------------------------------------------------------------------ */

const OS_SCHEMA_PAR_TYPE: Partial<Record<DdEntiteType, string>> = {
  personne: "Person",
  entreprise: "Company",
  organisation: "Organization",
};

function typeDepuisSchemaOs(schema: string): DdEntiteType {
  if (schema === "Person") return DdEntiteType.personne;
  if (schema === "Company") return DdEntiteType.entreprise;
  if (["Organization", "PublicBody", "LegalEntity"].includes(schema)) return DdEntiteType.organisation;
  if (schema === "Address") return DdEntiteType.lieu;
  return DdEntiteType.autre;
}

const TOPIC_LABELS: Record<string, string> = {
  sanction: "Sanctionné",
  "sanction.linked": "Lié à une sanction",
  "sanction.counter": "Contre-sanction",
  debarment: "Exclu des marchés publics",
  "role.pep": "Personne politiquement exposée",
  "role.rca": "Proche d'une PPE",
  "role.oligarch": "Oligarque",
  "role.diplo": "Diplomate",
  crime: "Criminalité",
  "crime.fraud": "Fraude",
  "crime.cyber": "Cybercriminalité",
  "crime.fin": "Criminalité financière",
  "crime.terror": "Terrorisme",
  "crime.traffick": "Trafic",
  "crime.war": "Crimes de guerre",
  "crime.boss": "Chef d'organisation criminelle",
  wanted: "Recherché",
  "corp.offshore": "Société offshore",
  "corp.shell": "Société écran",
  "export.control": "Contrôle des exportations",
  "reg.action": "Mesure réglementaire",
  "reg.warn": "Avertissement réglementaire",
  poi: "Personne d'intérêt",
  "gov.soe": "Entreprise publique",
};

function risqueDepuisTopics(topics: string[]): DdRisque {
  if (topics.some((t) => /^(sanction$|sanction\.linked|crime|wanted|debarment)/.test(t))) return DdRisque.eleve;
  if (topics.some((t) => /^(role\.(pep|rca|oligarch)|poi|export\.control|reg\.|corp\.(shell|offshore)|sanction\.counter)/.test(t)))
    return DdRisque.moyen;
  if (topics.length > 0) return DdRisque.faible;
  return DdRisque.aucun;
}

/** Clé de rapprochement par le nom : sans accents, casse, ponctuation ni forme juridique */
const FORMES_JURIDIQUES = new Set(["sa", "sarl", "sas", "sasu", "suarl", "gie", "ltd", "limited", "llc", "inc", "plc", "gmbh", "bv", "nv", "corp", "co", "cie", "et"]);
function cleNom(label: string) {
  return normalizeText(label)
    .split(" ")
    .filter((m) => m && !FORMES_JURIDIQUES.has(m))
    .join(" ");
}

const RANG_RISQUE: Record<DdRisque, number> = { aucun: 0, faible: 1, moyen: 2, eleve: 3 };
function risqueMax(a: DdRisque, b: DdRisque) {
  return RANG_RISQUE[a] >= RANG_RISQUE[b] ? a : b;
}

function strings(values: unknown[] | undefined): string[] {
  return (values ?? []).filter((v): v is string => typeof v === "string");
}

function attributsOs(e: OsEntity): Attributs {
  const p = e.properties ?? {};
  const out: Attributs = {};
  const set = (cle: string, valeurs: string[]) => {
    const v = [...new Set(valeurs)].filter(Boolean);
    if (v.length) out[cle] = v.slice(0, 8).join(" · ");
  };
  set("Autres noms", strings(p.alias).slice(0, 5));
  set("Date de naissance", strings(p.birthDate));
  set("Lieu de naissance", strings(p.birthPlace));
  set("Nationalité", strings(p.nationality).map((c) => c.toUpperCase()));
  set("Pays", strings(p.country).map((c) => c.toUpperCase()));
  set("Fonction", strings(p.position));
  set("Date de création", strings(p.incorporationDate));
  set("Numéro d'enregistrement", strings(p.registrationNumber));
  set("Identifiants", strings(p.idNumber));
  set("Adresse", strings(p.address));
  set("Site web", strings(p.website));
  const topics = strings(p.topics);
  set("Signalements", topics.map((t) => TOPIC_LABELS[t] ?? t));
  set("Listes", (e.datasets ?? []).slice(0, 8));
  // Sanctions détaillées (fiche imbriquée)
  const sanctions = (p.sanctions ?? []) as OsEntity[];
  set(
    "Sanctions",
    sanctions
      .filter((s) => typeof s === "object")
      .map((s) => [strings(s.properties?.authority)[0], strings(s.properties?.program)[0]].filter(Boolean).join(" — "))
  );
  out["Fiche OpenSanctions"] = `https://www.opensanctions.org/entities/${e.id}/`;
  out._opensanctions_id = e.id;
  return out;
}

/** Relations « interstitielles » d'OpenSanctions : schéma → [propriété côté A, propriété côté B, libellé A→B] */
const OS_RELATIONS: Record<string, [string, string, string]> = {
  Ownership: ["owner", "asset", "actionnaire de"],
  Directorship: ["director", "organization", "dirigeant de"],
  Employment: ["employee", "employer", "employé de"],
  Membership: ["member", "organization", "membre de"],
  Representation: ["agent", "client", "représente"],
  Family: ["person", "relative", "famille"],
  Associate: ["person", "associate", "associé à"],
  Succession: ["predecessor", "successor", "prédécesseur de"],
  UnknownLink: ["subject", "object", "lien avec"],
  Occupancy: ["holder", "post", "occupe le poste"],
};

/* ------------------------------------------------------------------ */

export default class DueDiligenceService {
  private readonly db = db;

  /* ---------------- Investigations ---------------- */

  async listInvestigations(userId: string) {
    const rows = await this.db.ddInvestigation.findMany({
      where: { user_id: userId },
      orderBy: { updatedAt: "desc" },
      include: {
        dossier: { select: { id_dossier: true, nom: true } },
        _count: { select: { entites: true, liens: true } },
        entites: { where: { risque: { in: [DdRisque.moyen, DdRisque.eleve] } }, select: { risque: true } },
      },
    });
    return rows.map(({ entites, _count, ...r }) => ({
      ...r,
      nb_entites: _count.entites,
      nb_liens: _count.liens,
      nb_risques_eleves: entites.filter((e) => e.risque === DdRisque.eleve).length,
      nb_risques_moyens: entites.filter((e) => e.risque === DdRisque.moyen).length,
    }));
  }

  private async assertDossier(userId: string, dossierId: string | null | undefined) {
    if (!dossierId) return;
    const dossier = await this.db.dossier.findFirst({ where: { id_dossier: dossierId, user_id: userId } });
    if (!dossier) throw new HttpException(400, "Dossier d'enquête introuvable");
  }

  async createInvestigation(userId: string, input: CreateInvestigationInput) {
    await this.assertDossier(userId, input.dossier_id);
    try {
      return await this.db.ddInvestigation.create({
        data: { nom: input.nom, description: input.description, user_id: userId, dossier_id: input.dossier_id ?? null },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new HttpException(409, "Une investigation porte déjà ce nom");
      }
      throw err;
    }
  }

  private async getOwned(userId: string, id: string) {
    const inv = await this.db.ddInvestigation.findFirst({ where: { id_investigation: id, user_id: userId } });
    if (!inv) throw new HttpException(404, "Investigation introuvable");
    return inv;
  }

  async getInvestigation(userId: string, id: string) {
    const inv = await this.db.ddInvestigation.findFirst({
      where: { id_investigation: id, user_id: userId },
      include: { dossier: { select: { id_dossier: true, nom: true } } },
    });
    if (!inv) throw new HttpException(404, "Investigation introuvable");
    return { ...inv, ...(await this.graphe(id)) };
  }

  async updateInvestigation(userId: string, id: string, input: UpdateInvestigationInput) {
    await this.getOwned(userId, id);
    await this.assertDossier(userId, input.dossier_id);
    try {
      return await this.db.ddInvestigation.update({ where: { id_investigation: id }, data: input });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new HttpException(409, "Une investigation porte déjà ce nom");
      }
      throw err;
    }
  }

  async deleteInvestigation(userId: string, id: string) {
    await this.getOwned(userId, id);
    await this.db.ddInvestigation.delete({ where: { id_investigation: id } });
  }

  private async graphe(investigationId: string) {
    const [entites, liens] = await Promise.all([
      this.db.ddEntite.findMany({ where: { investigation_id: investigationId }, orderBy: { createdAt: "asc" } }),
      this.db.ddLien.findMany({ where: { investigation_id: investigationId }, orderBy: { createdAt: "asc" } }),
    ]);
    return { entites, liens };
  }

  private async touch(investigationId: string) {
    await this.db.ddInvestigation.update({ where: { id_investigation: investigationId }, data: { updatedAt: new Date() } });
  }

  /* ---------------- Entités ---------------- */

  private async getEntiteOwned(userId: string, id: string) {
    const e = await this.db.ddEntite.findFirst({
      where: { id_entite: id, investigation: { user_id: userId } },
    });
    if (!e) throw new HttpException(404, "Entité introuvable");
    return e;
  }

  private async assertCapacite(investigationId: string, ajout = 1) {
    const n = await this.db.ddEntite.count({ where: { investigation_id: investigationId } });
    if (n + ajout > MAX_ENTITES) throw new HttpException(400, `Limite de ${MAX_ENTITES} entités par investigation atteinte`);
  }

  async createEntite(userId: string, investigationId: string, input: CreateEntiteInput) {
    await this.getOwned(userId, investigationId);
    await this.assertCapacite(investigationId);
    const { lier_a, ...data } = input;
    if (lier_a) await this.getEntiteOwned(userId, lier_a.entite_id);
    const entite = await this.db.ddEntite.create({
      data: { ...data, attributs: data.attributs ?? {}, investigation_id: investigationId },
    });
    if (lier_a) {
      const [source_id, cible_id] =
        lier_a.sens === "sortant" ? [lier_a.entite_id, entite.id_entite] : [entite.id_entite, lier_a.entite_id];
      await this.db.ddLien.create({ data: { investigation_id: investigationId, source_id, cible_id, type: lier_a.type } });
    }
    await this.touch(investigationId);
    return await this.graphe(investigationId);
  }

  async updateEntite(userId: string, id: string, input: UpdateEntiteInput) {
    const e = await this.getEntiteOwned(userId, id);
    // Les attributs techniques (« _… ») sont conservés même si le client ne les renvoie pas
    let attributs: Attributs | undefined;
    if (input.attributs) {
      const caches = Object.fromEntries(Object.entries(e.attributs as Attributs).filter(([k]) => k.startsWith("_")));
      attributs = { ...input.attributs, ...caches };
    }
    await this.db.ddEntite.update({
      where: { id_entite: id },
      data: { ...input, ...(attributs ? { attributs } : {}) },
    });
    await this.touch(e.investigation_id);
    return await this.graphe(e.investigation_id);
  }

  async deleteEntite(userId: string, id: string) {
    const e = await this.getEntiteOwned(userId, id);
    await this.db.ddEntite.delete({ where: { id_entite: id } });
    await this.touch(e.investigation_id);
    return await this.graphe(e.investigation_id);
  }

  async savePositions(userId: string, investigationId: string, input: PositionsInput) {
    await this.getOwned(userId, investigationId);
    await this.db.$transaction(
      input.positions.map((p) =>
        this.db.ddEntite.updateMany({
          where: { id_entite: p.id, investigation_id: investigationId },
          data: { pos_x: p.x, pos_y: p.y },
        })
      )
    );
  }

  /* ---------------- Liens ---------------- */

  async createLien(userId: string, investigationId: string, input: CreateLienInput) {
    await this.getOwned(userId, investigationId);
    if (input.source_id === input.cible_id) throw new HttpException(400, "Une entité ne peut pas être liée à elle-même");
    const count = await this.db.ddEntite.count({
      where: { investigation_id: investigationId, id_entite: { in: [input.source_id, input.cible_id] } },
    });
    if (count !== 2) throw new HttpException(400, "Les deux entités doivent appartenir à l'investigation");
    try {
      await this.db.ddLien.create({ data: { ...input, investigation_id: investigationId } });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new HttpException(409, "Ce lien existe déjà");
      }
      throw err;
    }
    await this.touch(investigationId);
    return await this.graphe(investigationId);
  }

  private async getLienOwned(userId: string, id: string) {
    const l = await this.db.ddLien.findFirst({ where: { id_lien: id, investigation: { user_id: userId } } });
    if (!l) throw new HttpException(404, "Lien introuvable");
    return l;
  }

  async updateLien(userId: string, id: string, input: UpdateLienInput) {
    const l = await this.getLienOwned(userId, id);
    await this.db.ddLien.update({ where: { id_lien: id }, data: input });
    return await this.graphe(l.investigation_id);
  }

  async deleteLien(userId: string, id: string) {
    const l = await this.getLienOwned(userId, id);
    await this.db.ddLien.delete({ where: { id_lien: id } });
    return await this.graphe(l.investigation_id);
  }

  /* ---------------- Outils communs aux transformations ---------------- */

  /** Trouve ou crée une entité issue d'une source externe (pas de doublon dans une investigation). */
  private async upsertExterne(
    investigationId: string,
    existantes: DdEntite[],
    data: {
      type: DdEntiteType;
      label: string;
      source: string;
      source_id: string;
      attributs?: Attributs;
      risque?: DdRisque;
      description?: string;
      pos?: { x: number; y: number };
    }
  ): Promise<{ entite: DdEntite; cree: boolean; parNom?: boolean }> {
    const cleCachee = `_${data.source}_id`;
    const deja = existantes.find(
      (e) =>
        (e.source === data.source && e.source_id === data.source_id) ||
        (e.attributs as Attributs)?.[cleCachee] === data.source_id
    );
    if (deja) {
      const attributs = { ...(data.attributs ?? {}), ...(deja.attributs as Attributs) };
      const maj = await this.db.ddEntite.update({
        where: { id_entite: deja.id_entite },
        data: { attributs, risque: risqueMax(deja.risque, data.risque ?? DdRisque.aucun) },
      });
      Object.assign(deja, maj);
      return { entite: deja, cree: false };
    }
    // Même type et même nom qu'une entité déjà présente : on la réutilise pour que le graphe se connecte
    // (sans fusionner ses attributs : l'identité n'est établie que par le nom)
    const cle = cleNom(data.label);
    const homonyme =
      cle.length >= 4 && data.type !== DdEntiteType.article
        ? existantes.find((e) => e.type === data.type && cleNom(e.label) === cle)
        : undefined;
    if (homonyme) return { entite: homonyme, cree: false, parNom: true };

    const entite = await this.db.ddEntite.create({
      data: {
        investigation_id: investigationId,
        type: data.type,
        label: data.label.slice(0, 300),
        description: data.description,
        source: data.source,
        source_id: data.source_id,
        attributs: { ...(data.attributs ?? {}), [cleCachee]: data.source_id },
        risque: data.risque ?? DdRisque.aucun,
        pos_x: data.pos?.x,
        pos_y: data.pos?.y,
      },
    });
    existantes.push(entite);
    return { entite, cree: true };
  }

  private async lier(
    investigationId: string,
    source_id: string,
    cible_id: string,
    type: string,
    origine: string,
    confiance: DdConfiance = DdConfiance.probable,
    description?: string
  ) {
    if (source_id === cible_id) return false;
    const r = await this.db.ddLien.createMany({
      data: [{ investigation_id: investigationId, source_id, cible_id, type, origine, confiance, description }],
      skipDuplicates: true,
    });
    return r.count > 0;
  }

  /** Position initiale des nouvelles entités : en cercle autour de l'entité de départ */
  private positionAutour(centre: DdEntite, i: number, n: number) {
    if (centre.pos_x == null || centre.pos_y == null) return undefined;
    const angle = (2 * Math.PI * i) / Math.max(n, 1);
    const r = 170 + (n > 12 ? 60 : 0);
    return { x: centre.pos_x + r * Math.cos(angle), y: centre.pos_y + r * Math.sin(angle) };
  }

  /* ---------------- Transformation : veille ---------------- */

  /** Cherche l'entité dans tous les articles collectés par Sentinelle et relie les articles trouvés. */
  async transformationVeille(userId: string, id: string) {
    const entite = await this.getEntiteOwned(userId, id);
    const mots = normalizeText(entite.label).split(" ").filter((m) => m.length >= 2);
    if (mots.join("").length < 4) throw new HttpException(400, "Nom trop court pour une recherche fiable");
    const motif = `%${mots.join("%")}%`;
    const texte = Prisma.sql`translate(replace(lower(coalesce(a.titre, '') || ' ' || coalesce(a.description, '')), 'œ', 'oe'), ${SQL_ACCENTS_FROM}, ${SQL_ACCENTS_TO})`;
    const articles = await this.db.$queryRaw<
      { id_article: string; titre: string; lien: string; description: string | null; date_publication: Date | null; flux_nom: string }[]
    >`
      SELECT a.id_article, a.titre, a.lien, a.description, a.date_publication, f.nom AS flux_nom
      FROM articles a JOIN flux f ON f.id_flux = a.flux_id
      WHERE ${texte} LIKE ${motif}
      ORDER BY a.date_publication DESC NULLS LAST
      LIMIT ${MAX_ARTICLES_VEILLE}
    `;

    await this.assertCapacite(entite.investigation_id, articles.length);
    const existantes = await this.db.ddEntite.findMany({ where: { investigation_id: entite.investigation_id } });
    // Les autres entités « nommées » de l'investigation, pour détecter les co-citations
    const autres = existantes
      .filter((e) => e.id_entite !== entite.id_entite && ["personne", "entreprise", "organisation", "lieu"].includes(e.type))
      .map((e) => ({ e, re: this.regexNom(e.label) }))
      .filter((x): x is { e: DdEntite; re: RegExp } => x.re !== null);

    let nouvelles = 0;
    let coCitations = 0;
    for (const [i, a] of articles.entries()) {
      const { entite: noeud, cree } = await this.upsertExterne(entite.investigation_id, existantes, {
        type: DdEntiteType.article,
        label: a.titre,
        source: "veille",
        source_id: a.id_article,
        description: a.description?.slice(0, 600) ?? undefined,
        attributs: {
          Lien: a.lien,
          Source: a.flux_nom,
          ...(a.date_publication ? { Date: a.date_publication.toISOString().slice(0, 10) } : {}),
        },
        pos: this.positionAutour(entite, i, articles.length),
      });
      if (cree) nouvelles++;
      await this.lier(entite.investigation_id, entite.id_entite, noeud.id_entite, "cité dans", "veille");
      const texteArticle = normalizeText(`${a.titre} ${a.description ?? ""}`);
      for (const { e, re } of autres) {
        if (re.test(texteArticle) && (await this.lier(entite.investigation_id, e.id_entite, noeud.id_entite, "cité dans", "veille"))) {
          coCitations++;
        }
      }
    }
    await this.touch(entite.investigation_id);
    return {
      ...(await this.graphe(entite.investigation_id)),
      resume:
        articles.length === 0
          ? `Aucun article ne mentionne « ${entite.label} » dans la veille.`
          : `${articles.length} article${articles.length > 1 ? "s" : ""} trouvé${articles.length > 1 ? "s" : ""} (${nouvelles} nouveau${nouvelles > 1 ? "x" : ""})` +
            (coCitations ? `, ${coCitations} co-citation${coCitations > 1 ? "s" : ""} avec d'autres entités` : ""),
    };
  }

  private regexNom(label: string): RegExp | null {
    const mots = normalizeText(label).split(" ").filter((m) => m.length >= 2);
    if (mots.join("").length < 4) return null;
    return new RegExp(`\\b${mots.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\W+(?:\\w+\\W+){0,2}")}\\b`);
  }

  /* ---------------- Transformations : OpenSanctions ---------------- */

  async opensanctionsRecherche(userId: string, id: string): Promise<{ candidats: Candidat[] }> {
    const entite = await this.getEntiteOwned(userId, id);
    const attrs = entite.attributs as Attributs;
    const pays = (attrs["Pays"] ?? attrs["Nationalité"] ?? "").split(/[·,]/)[0]?.trim().toLowerCase();
    const resultats = await openSanctions.match({
      name: entite.label,
      schema: OS_SCHEMA_PAR_TYPE[entite.type] ?? "LegalEntity",
      country: pays && pays.length === 2 ? pays : undefined,
      birthDate: attrs["Date de naissance"]?.slice(0, 10),
    });
    return {
      candidats: resultats.map((r) => {
        const p = r.properties ?? {};
        const topics = strings(p.topics);
        return {
          id: r.id,
          label: r.caption ?? strings(p.name)[0] ?? r.id,
          type: typeDepuisSchemaOs(r.schema),
          score: r.score,
          risques: topics.map((t) => TOPIC_LABELS[t] ?? t),
          details: [
            strings(p.birthDate)[0] && `Né(e) le ${strings(p.birthDate)[0]}`,
            strings(p.country).length && `Pays : ${strings(p.country).map((c) => c.toUpperCase()).join(", ")}`,
            strings(p.position)[0],
            (r.datasets ?? []).length && `${r.datasets!.length} source${r.datasets!.length > 1 ? "s" : ""} : ${r.datasets!.slice(0, 3).join(", ")}`,
          ].filter((x): x is string => Boolean(x)),
          url: `https://www.opensanctions.org/entities/${r.id}/`,
        };
      }),
    };
  }

  async opensanctionsImporter(userId: string, id: string, input: ImporterCandidatInput) {
    const entite = await this.getEntiteOwned(userId, id);
    const fiche = await openSanctions.getEntity(input.candidat_id);
    const attributs = attributsOs(fiche);
    const risque = risqueDepuisTopics(strings(fiche.properties?.topics));

    if (input.mode === "enrichir") {
      await this.db.ddEntite.update({
        where: { id_entite: entite.id_entite },
        data: {
          attributs: { ...attributs, ...(entite.attributs as Attributs) , _opensanctions_id: fiche.id },
          risque: risqueMax(entite.risque, risque),
        },
      });
    } else {
      await this.assertCapacite(entite.investigation_id);
      const existantes = await this.db.ddEntite.findMany({ where: { investigation_id: entite.investigation_id } });
      const { entite: nouvelle } = await this.upsertExterne(entite.investigation_id, existantes, {
        type: typeDepuisSchemaOs(fiche.schema),
        label: fiche.caption ?? entite.label,
        source: "opensanctions",
        source_id: fiche.id,
        attributs,
        risque,
        pos: this.positionAutour(entite, 1, 4),
      });
      await this.lier(entite.investigation_id, entite.id_entite, nouvelle.id_entite, "correspondance possible", "opensanctions", DdConfiance.a_verifier);
    }
    await this.touch(entite.investigation_id);
    return {
      ...(await this.graphe(entite.investigation_id)),
      resume: risque === DdRisque.aucun ? "Fiche OpenSanctions importée" : `Fiche importée — signalement : ${attributs["Signalements"] ?? risque}`,
    };
  }

  /** Développe les relations connues d'OpenSanctions (propriété, direction, famille, associés…). */
  async opensanctionsRelations(userId: string, id: string) {
    const entite = await this.getEntiteOwned(userId, id);
    const osId = (entite.attributs as Attributs)._opensanctions_id ?? (entite.source === "opensanctions" ? entite.source_id : null);
    if (!osId) throw new HttpException(400, "Relie d'abord cette entité à une fiche OpenSanctions (vérification sanctions & PPE)");
    const fiche = await openSanctions.getEntity(osId);

    type Relation = { autre: OsEntity; type: string; sortant: boolean; details?: string };
    const relations: Relation[] = [];
    for (const valeurs of Object.values(fiche.properties ?? {})) {
      for (const v of valeurs as unknown[]) {
        if (!v || typeof v !== "object") continue;
        const rel = v as OsEntity;
        const def = OS_RELATIONS[rel.schema];
        if (!def) continue;
        const [cleA, cleB, libelle] = def;
        const cote = (cle: string) => (rel.properties?.[cle] ?? []) as unknown[];
        const estMoi = (x: unknown) => x === fiche.id || (typeof x === "object" && (x as OsEntity)?.id === fiche.id);
        const jeSuisA = cote(cleA).some(estMoi);
        const autres = (jeSuisA ? cote(cleB) : cote(cleA)).filter(
          (x): x is OsEntity => typeof x === "object" && x !== null && (x as OsEntity).id !== fiche.id
        );
        const precision = strings(rel.properties?.relationship)[0] ?? strings(rel.properties?.role)[0];
        const pct = strings(rel.properties?.percentage)[0];
        for (const autre of autres) {
          relations.push({
            autre,
            type: rel.schema === "Family" || rel.schema === "Associate" ? precision || libelle : libelle,
            sortant: jeSuisA,
            details: [pct && `${pct} %`, strings(rel.properties?.startDate)[0] && `depuis ${strings(rel.properties?.startDate)[0]}`]
              .filter(Boolean)
              .join(", ") || undefined,
          });
        }
      }
    }

    await this.assertCapacite(entite.investigation_id, relations.length);
    const existantes = await this.db.ddEntite.findMany({ where: { investigation_id: entite.investigation_id } });
    let nouvelles = 0;
    for (const [i, r] of relations.entries()) {
      const { entite: noeud, cree, parNom } = await this.upsertExterne(entite.investigation_id, existantes, {
        type: typeDepuisSchemaOs(r.autre.schema),
        label: r.autre.caption ?? strings(r.autre.properties?.name)[0] ?? r.autre.id,
        source: "opensanctions",
        source_id: r.autre.id,
        attributs: attributsOs(r.autre),
        risque: risqueDepuisTopics(strings(r.autre.properties?.topics)),
        pos: this.positionAutour(entite, i, relations.length),
      });
      if (cree) nouvelles++;
      const [s, c] = r.sortant ? [entite.id_entite, noeud.id_entite] : [noeud.id_entite, entite.id_entite];
      await this.lier(
        entite.investigation_id, s, c, r.type, "opensanctions",
        parNom ? DdConfiance.probable : DdConfiance.confirme,
        [r.details, parNom && "rapproché par le nom"].filter(Boolean).join(", ") || undefined
      );
    }
    await this.touch(entite.investigation_id);
    return {
      ...(await this.graphe(entite.investigation_id)),
      resume: relations.length
        ? `${relations.length} relation${relations.length > 1 ? "s" : ""} trouvée${relations.length > 1 ? "s" : ""} (${nouvelles} nouvelle${nouvelles > 1 ? "s" : ""} entité${nouvelles > 1 ? "s" : ""})`
        : "Aucune relation connue d'OpenSanctions pour cette entité",
    };
  }

  /* ---------------- Transformations : OpenCorporates ---------------- */

  private attributsSociete(c: OcCompany): Attributs {
    const out: Attributs = {};
    const set = (k: string, v?: string | null) => {
      if (v) out[k] = v;
    };
    set("Juridiction", c.jurisdiction_code?.toUpperCase());
    set("Numéro d'enregistrement", c.company_number);
    set("Forme", c.company_type);
    set("Statut", c.current_status);
    set("Date de création", c.incorporation_date);
    set("Date de dissolution", c.dissolution_date);
    set("Adresse", c.registered_address_in_full);
    set("Fiche OpenCorporates", c.opencorporates_url);
    out._opencorporates_id = `${c.jurisdiction_code}/${c.company_number}`;
    return out;
  }

  async opencorporatesRecherche(userId: string, id: string): Promise<{ candidats: Candidat[] }> {
    const entite = await this.getEntiteOwned(userId, id);
    if (entite.type === DdEntiteType.personne) {
      const officers = await openCorporates.searchOfficers(entite.label);
      return {
        candidats: officers.map((o) => ({
          id: `officer:${o.id}`,
          label: o.name,
          type: DdEntiteType.personne,
          risques: [],
          details: [
            [o.position, o.company?.name].filter(Boolean).join(" — "),
            o.company?.jurisdiction_code && `Juridiction : ${o.company.jurisdiction_code.toUpperCase()}`,
            o.start_date && `Depuis ${o.start_date}${o.end_date ? ` jusqu'au ${o.end_date}` : ""}`,
            o.inactive ? "Mandat terminé" : null,
          ].filter((x): x is string => Boolean(x)),
          url: o.opencorporates_url,
        })),
      };
    }
    const societes = await openCorporates.searchCompanies(entite.label);
    return {
      candidats: societes.map((c) => ({
        id: `company:${c.jurisdiction_code}/${c.company_number}`,
        label: c.name,
        type: DdEntiteType.entreprise,
        risques: [],
        details: [
          `${c.jurisdiction_code?.toUpperCase()} · n° ${c.company_number}`,
          c.current_status && `Statut : ${c.current_status}`,
          c.incorporation_date && `Créée le ${c.incorporation_date}`,
          c.registered_address_in_full,
        ].filter((x): x is string => Boolean(x)),
        url: c.opencorporates_url,
      })),
    };
  }

  async opencorporatesImporter(userId: string, id: string, input: ImporterCandidatInput) {
    const entite = await this.getEntiteOwned(userId, id);
    const existantes = await this.db.ddEntite.findMany({ where: { investigation_id: entite.investigation_id } });
    const [kind, ref] = [input.candidat_id.split(":")[0], input.candidat_id.slice(input.candidat_id.indexOf(":") + 1)];

    if (kind === "company") {
      const [jur, ...num] = ref.split("/");
      const societe = await openCorporates.getCompany(jur, num.join("/"));
      const attributs = this.attributsSociete(societe);
      if (input.mode === "enrichir") {
        await this.db.ddEntite.update({
          where: { id_entite: entite.id_entite },
          data: { attributs: { ...attributs, ...(entite.attributs as Attributs), _opencorporates_id: attributs._opencorporates_id } },
        });
      } else {
        await this.assertCapacite(entite.investigation_id);
        const { entite: noeud } = await this.upsertExterne(entite.investigation_id, existantes, {
          type: DdEntiteType.entreprise,
          label: societe.name,
          source: "opencorporates",
          source_id: attributs._opencorporates_id,
          attributs,
          pos: this.positionAutour(entite, 1, 4),
        });
        await this.lier(entite.investigation_id, entite.id_entite, noeud.id_entite, "correspondance possible", "opencorporates", DdConfiance.a_verifier);
      }
    } else if (kind === "officer") {
      // Un mandat trouvé pour une personne : on ajoute la société et le lien « dirigeant de »
      const officer: OcOfficer = await openCorporates.getOfficer(ref);
      if (!officer.company) throw new HttpException(404, "Société du mandat introuvable");
      await this.assertCapacite(entite.investigation_id);
      const companyId = `${officer.company.jurisdiction_code}/${officer.company.company_number}`;
      const { entite: societe } = await this.upsertExterne(entite.investigation_id, existantes, {
        type: DdEntiteType.entreprise,
        label: officer.company.name,
        source: "opencorporates",
        source_id: companyId,
        attributs: {
          Juridiction: officer.company.jurisdiction_code.toUpperCase(),
          "Numéro d'enregistrement": officer.company.company_number,
          ...(officer.company.opencorporates_url ? { "Fiche OpenCorporates": officer.company.opencorporates_url } : {}),
        },
        pos: this.positionAutour(entite, 1, 4),
      });
      await this.lier(
        entite.investigation_id,
        entite.id_entite,
        societe.id_entite,
        "dirigeant de",
        "opencorporates",
        // Homonymie possible : la correspondance nom → mandat reste à vérifier
        DdConfiance.a_verifier,
        [officer.position, officer.start_date && `depuis ${officer.start_date}`, officer.inactive && "mandat terminé"]
          .filter(Boolean)
          .join(", ") || undefined
      );
    } else {
      throw new HttpException(400, "Candidat inconnu");
    }
    await this.touch(entite.investigation_id);
    return { ...(await this.graphe(entite.investigation_id)), resume: "Données du registre importées" };
  }

  /** Dirigeants d'une société connue d'OpenCorporates. */
  async opencorporatesDirigeants(userId: string, id: string) {
    const entite = await this.getEntiteOwned(userId, id);
    const ocId = (entite.attributs as Attributs)._opencorporates_id ?? (entite.source === "opencorporates" ? entite.source_id : null);
    if (!ocId) throw new HttpException(400, "Relie d'abord cette entité à une société du registre (recherche OpenCorporates)");
    const [jur, ...num] = ocId.split("/");
    const societe = await openCorporates.getCompany(jur, num.join("/"));
    const dirigeants = (societe.officers ?? []).map((o) => o.officer).slice(0, 40);

    await this.assertCapacite(entite.investigation_id, dirigeants.length);
    const existantes = await this.db.ddEntite.findMany({ where: { investigation_id: entite.investigation_id } });
    let nouvelles = 0;
    for (const [i, o] of dirigeants.entries()) {
      const { entite: noeud, cree, parNom } = await this.upsertExterne(entite.investigation_id, existantes, {
        type: /\b(ltd|limited|sarl|sa|llc|inc|gmbh|plc|corp|company|holding)\b/i.test(o.name) ? DdEntiteType.entreprise : DdEntiteType.personne,
        label: o.name,
        source: "opencorporates",
        source_id: `officer/${o.id}`,
        attributs: {
          ...(o.nationality ? { Nationalité: o.nationality } : {}),
          ...(o.occupation ? { Profession: o.occupation } : {}),
          ...(o.opencorporates_url ? { "Fiche OpenCorporates": o.opencorporates_url } : {}),
        },
        pos: this.positionAutour(entite, i, dirigeants.length),
      });
      if (cree) nouvelles++;
      await this.lier(
        entite.investigation_id,
        noeud.id_entite,
        entite.id_entite,
        "dirigeant de",
        "opencorporates",
        parNom ? DdConfiance.probable : DdConfiance.confirme,
        [o.position, o.start_date && `depuis ${o.start_date}`, o.end_date && `jusqu'au ${o.end_date}`, o.inactive && "mandat terminé", parNom && "rapproché par le nom"]
          .filter(Boolean)
          .join(", ") || undefined
      );
    }
    await this.touch(entite.investigation_id);
    return {
      ...(await this.graphe(entite.investigation_id)),
      resume: dirigeants.length
        ? `${dirigeants.length} dirigeant${dirigeants.length > 1 ? "s" : ""} (${nouvelles} nouveau${nouvelles > 1 ? "x" : ""})`
        : "Le registre ne mentionne aucun dirigeant pour cette société",
    };
  }

  disponibilites() {
    return { veille: true, opensanctions: openSanctions.isConfigured(), opencorporates: openCorporates.isConfigured() };
  }
}
