/**
 * Cauri IA : notes rédigées par le modèle local à partir des articles collectés.
 * Une note passe par une file : le serveur n'a pas de carte graphique, il n'en rédige qu'une à la fois.
 */
import { db } from "../../config/db";
import { HttpException } from "../../utils/HttpExceptions";
import { RevueDePresseService, texteSimple, dateLongue } from "../RevueDePresseService";
import PushService from "../PushService";
import { CONSIGNE_SYSTEME, LIBELLES, RUBRIQUES, SCHEMA_REPONSE, type ReponseCauri, type Rubrique, type TypeCauri } from "./structures";
import { rubriquesModele } from "./modeleStructure";
import { noteDocx, notePdf, type SourceNote } from "./miseEnPage";
import { bandesPng } from "../modeles/papierEnTete";
import { docxVersPdf, docxVierge } from "../modeles/formats";
import { typographie } from "../modeles/polices";
import { etatOllama, generer, CAURI_MODELE } from "./ollama";

import { LIBELLES_CATEGORIES, filtreCategories, sansDoublons, type Categorie } from "../modeles/categories";

export type ParamsNote = {
    type_note: TypeCauri;
    titre?: string;
    modele_id?: string | null;
    jours: number;
    /** Plusieurs catégories possibles ; vide = toutes. `categorie` : anciennes demandes. */
    categories?: Categorie[] | null;
    categorie?: Categorie | null;
    region?: string | null;
    pays?: string | null;
    dossier_id?: string | null;
    sujet?: string | null;
};

const MAX_ARTICLES = Number(process.env.CAURI_MAX_ARTICLES) || 30;
const MAX_EN_FILE_PAR_UTILISATEUR = 3;

type ArticleNote = {
    titre: string;
    resume: string | null;
    description: string | null;
    lien: string;
    date_publication: Date | null;
    createdAt: Date;
    categorie: string | null;
    flux: { nom: string; pays: string | null; region: string | null; ville: string | null };
};

const revues = new RevueDePresseService();
const push = new PushService();

export class CauriService {
    /* ----------------------------- Demandes ----------------------------- */

    async demander(userId: string, p: ParamsNote) {
        const enFile = await db.noteCauri.count({ where: { user_id: userId, statut: { in: ["en_attente", "en_cours"] } } });
        if (enFile >= MAX_EN_FILE_PAR_UTILISATEUR) {
            throw new HttpException(429, "Tu as déjà 3 notes en préparation. Attends qu’une soit prête pour en demander une autre.");
        }
        if (p.modele_id) await revues.assertOwnsTemplate(userId, p.modele_id);
        if (p.dossier_id) {
            const d = await db.dossier.findUnique({ where: { id_dossier: p.dossier_id }, select: { user_id: true } });
            if (!d || d.user_id !== userId) throw new HttpException(404, "Enquête introuvable");
        }
        if (p.type_note === "note_profil" && !p.sujet?.trim()) {
            throw new HttpException(400, "Indique la personne, l’entreprise ou l’institution à profiler.");
        }

        // On vérifie tout de suite qu'il y a de quoi écrire, pour ne pas faire attendre pour rien
        const articles = await this.articles(userId, p);
        if (articles.length === 0) {
            throw new HttpException(404, "Aucun article ne correspond à ces critères sur la période. Élargis la période, la zone ou les sources.");
        }

        const titre = (p.titre?.trim() || this.titreParDefaut(p)).slice(0, 160);
        const note = await db.noteCauri.create({
            data: {
                user_id: userId,
                modele_id: p.modele_id ?? null,
                type_note: p.type_note,
                titre,
                params: {
                    jours: p.jours,
                    categories: cats(p),
                    region: p.region ?? null,
                    pays: p.pays ?? null,
                    dossier_id: p.dossier_id ?? null,
                    sujet: p.sujet?.trim() || null,
                    // Sans titre choisi, celui proposé par Cauri remplacera le titre provisoire
                    titre_auto: !p.titre?.trim(),
                },
                etape: "En file d’attente",
            },
            select: SELECTION,
        });
        cauriFile.reveiller();
        return { ...note, position: await this.position(note.id_note) };
    }

    private titreParDefaut(p: ParamsNote) {
        const morceaux: string[] = [LIBELLES[p.type_note]];
        if (p.sujet?.trim()) morceaux.push(p.sujet.trim());
        else if (cats(p).length) morceaux.push(cats(p).map((c) => LIBELLES_CATEGORIES[c].toLowerCase()).join(", "));
        if (p.region) morceaux.push(p.region);
        else if (p.pays) morceaux.push(p.pays);
        return morceaux.join(" – ");
    }

    async mesNotes(userId: string) {
        const notes = await db.noteCauri.findMany({
            where: { user_id: userId },
            orderBy: { createdAt: "desc" },
            take: 30,
            select: SELECTION,
        });
        const attente = await db.noteCauri.findMany({
            where: { statut: "en_attente" },
            orderBy: { createdAt: "asc" },
            select: { id_note: true },
        });
        return notes.map((n) => ({
            ...n,
            position: n.statut === "en_attente" ? attente.findIndex((a) => a.id_note === n.id_note) + 1 : null,
        }));
    }

    async uneNote(userId: string, id: string) {
        const n = await db.noteCauri.findUnique({ where: { id_note: id }, select: { ...SELECTION, user_id: true, texte: true } });
        if (!n || n.user_id !== userId) throw new HttpException(404, "Note introuvable");
        const { user_id: _u, ...reste } = n;
        return { ...reste, position: n.statut === "en_attente" ? await this.position(id) : null };
    }

    async fichier(userId: string, id: string, voulu?: "pdf" | "docx") {
        const n = await db.noteCauri.findUnique({
            where: { id_note: id },
            select: { user_id: true, titre: true, format: true, contenu: true, contenu_pdf: true, contenu_docx: true },
        });
        if (!n || n.user_id !== userId) throw new HttpException(404, "Note introuvable");
        if (!n.contenu) throw new HttpException(409, "Cette note n’est pas encore prête.");
        const autre = voulu === "pdf" ? n.contenu_pdf : voulu === "docx" ? n.contenu_docx : null;
        if (voulu && autre) return { titre: n.titre, format: voulu, contenu: Buffer.from(autre) };
        return { titre: n.titre, format: n.format ?? "pdf", contenu: Buffer.from(n.contenu) };
    }

    async supprimer(userId: string, id: string) {
        const n = await db.noteCauri.findUnique({ where: { id_note: id }, select: { user_id: true, statut: true } });
        if (!n || n.user_id !== userId) throw new HttpException(404, "Note introuvable");
        if (n.statut === "en_cours") cauriFile.annuler(id);
        await db.noteCauri.delete({ where: { id_note: id } });
    }

    private async position(id: string) {
        const n = await db.noteCauri.findUnique({ where: { id_note: id }, select: { createdAt: true } });
        if (!n) return null;
        return (await db.noteCauri.count({ where: { statut: "en_attente", createdAt: { lte: n.createdAt } } })) || null;
    }

    async etat() {
        const [ollama, enAttente, enCours, dernieres] = await Promise.all([
            etatOllama(),
            db.noteCauri.count({ where: { statut: "en_attente" } }),
            db.noteCauri.count({ where: { statut: "en_cours" } }),
            db.noteCauri.findMany({
                where: { statut: "terminee", duree_ms: { not: null } },
                orderBy: { fin_at: "desc" },
                take: 10,
                select: { duree_ms: true },
            }),
        ]);
        const dureeMoyenneS = dernieres.length
            ? Math.round(dernieres.reduce((s, d) => s + (d.duree_ms ?? 0), 0) / dernieres.length / 1000)
            : null;
        return { disponible: ollama.joignable && ollama.modeleInstalle, ollama, enAttente, enCours, dureeMoyenneS };
    }

    /* ------------------------------ Articles ----------------------------- */

    async articles(userId: string, p: Pick<ParamsNote, "jours" | "categorie" | "categories" | "region" | "pays" | "dossier_id" | "sujet">): Promise<ArticleNote[]> {
        const jours = Math.min(31, Math.max(1, p.jours));
        const depuis = new Date(Date.now() - jours * 86_400_000);

        // Sources : celles d'une enquête, sinon les sources suivies et le catalogue
        let fluxFiltre: object = { OR: [{ subscribers: { some: { user_id: userId } } }, { is_suggestion: true }] };
        if (p.dossier_id) {
            const ids = (await db.dossierFlux.findMany({ where: { dossier_id: p.dossier_id } })).map((d) => d.flux_id);
            fluxFiltre = { AND: [fluxFiltre, { id_flux: { in: ids } }] };
        }
        const zone: object[] = [];
        if (p.region) zone.push({ flux: { region: p.region } });
        else if (p.pays) zone.push({ flux: { pays: p.pays } });

        const motsSujet = (p.sujet ?? "")
            .split(/[\s,;]+/)
            .map((m) => m.trim())
            .filter((m) => m.length >= 3)
            .slice(0, 6);

        const ou = [{ date_publication: { gte: depuis } }, { date_publication: null, createdAt: { gte: depuis } }];
        const where = {
            AND: [
                { flux: fluxFiltre },
                { OR: ou },
                ...zone,
                ...(cats(p).length ? [filtreCategories(cats(p))] : []),
                ...(motsSujet.length
                    ? [
                          {
                              OR: motsSujet.flatMap((m) => [
                                  { titre: { contains: m, mode: "insensitive" as const } },
                                  { resume: { contains: m, mode: "insensitive" as const } },
                                  { description: { contains: m, mode: "insensitive" as const } },
                              ]),
                          },
                      ]
                    : []),
            ],
        };
        const select = {
            titre: true,
            resume: true,
            description: true,
            lien: true,
            date_publication: true,
            createdAt: true,
            categorie: true,
            flux: { select: { nom: true, pays: true, region: true, ville: true } },
        };
        const trouves = await db.article.findMany({
            where,
            orderBy: [{ date_publication: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
            take: MAX_ARTICLES * 3,
            select,
        });
        return sansDoublons(trouves).slice(0, MAX_ARTICLES);
    }

    /* ------------------------------ Rédaction ---------------------------- */

    async rediger(id: string, signal: AbortSignal, maj: (etape: string, progression: number) => Promise<void>) {
        const note = await db.noteCauri.findUniqueOrThrow({ where: { id_note: id } });
        const p = note.params as unknown as ParamsNote;
        const type = note.type_note as TypeCauri;

        await maj("Lecture des articles", 5);
        const articles = await this.articles(note.user_id, { ...p, type_note: type } as ParamsNote);
        if (articles.length === 0) throw new Error("Plus aucun article ne correspond à ces critères.");

        // Modèle de l'utilisateur : ses rubriques et son format
        let octets: Buffer | null = null;
        let format: "pdf" | "docx" = "pdf";
        let rubriques: Rubrique[] = RUBRIQUES[type];
        if (note.modele_id) {
            const m = await db.modelePdf.findUnique({ where: { id_modele: note.modele_id } });
            if (m) {
                octets = await revues.octetsModele(m);
                format = m.type === "docx" ? "docx" : "pdf";
                const duModele = await rubriquesModele(octets, format);
                if (duModele.length) {
                    rubriques = duModele.map((t) => ({
                        titre: t,
                        consigne: RUBRIQUES[type].find((r) => cle(r.titre) === cle(t))?.consigne ?? "Rédige cette rubrique à partir des articles.",
                    }));
                }
            }
        }

        const sources: SourceNote[] = articles.map((a, i) => ({
            n: i + 1,
            titre: a.titre,
            source: a.flux.nom,
            lien: a.lien,
            date: a.date_publication ?? a.createdAt,
        }));
        const prompt = this.prompt(type, p, rubriques, articles);

        await maj("Rédaction en cours", 12);
        const debut = Date.now();
        // Une note fait en général 900 à 1 800 jetons : la progression avance de 15 à 90 %
        const { texte } = await generer({
            systeme: CONSIGNE_SYSTEME,
            prompt,
            schema: SCHEMA_REPONSE,
            signal,
            surJeton: (n) => void maj("Rédaction en cours", Math.min(90, 15 + Math.round((n / 1600) * 75))).catch(() => {}),
        });
        const reponse = this.lire(texte, rubriques);

        await maj("Mise en page", 93);
        const titre = (p as { titre_auto?: boolean }).titre_auto && reponse.titre ? reponse.titre.slice(0, 160) : note.titre;
        const entete = {
            titre,
            libelle: LIBELLES[type],
            periode: `${articles.length} articles des ${p.jours} derniers jours`,
        };
        // On ne garde en sources que les articles réellement cités
        const cites = this.cites(reponse);
        const utiles = cites.size ? sources.filter((s) => cites.has(s.n)) : sources;
        // Toujours Word et PDF. Modèle Word : PDF converti du Word ; modèle PDF : Word avec son en-tête en image
        const u = await db.user.findUnique({ where: { id_user: note.user_id }, select: { police_titres: true, police_texte: true } });
        const typo = typographie(u);
        let docx: Buffer;
        let pdf: Buffer;
        if (format === "docx" && octets) {
            docx = await noteDocx(octets, entete, reponse, utiles, typo);
            pdf = (await docxVersPdf(docx)) ?? (await notePdf(null, entete, reponse, utiles, typo));
        } else {
            pdf = await notePdf(octets, entete, reponse, utiles, typo);
            docx = await noteDocx(await docxVierge(octets ? await bandesPng(octets) : null), entete, reponse, utiles, typo);
        }
        const contenu = format === "docx" ? docx : pdf;

        return { reponse, contenu, docx, pdf, format, titre, nbArticles: articles.length, dureeRedaction: Date.now() - debut };
    }

    private prompt(type: TypeCauri, p: ParamsNote, rubriques: Rubrique[], articles: ArticleNote[]) {
        const cadre: string[] = [`Type de note : ${LIBELLES[type]}.`, `Période : les ${p.jours} derniers jours (au ${dateLongue(new Date())}).`];
        if (p.sujet) cadre.push(`${type === "note_profil" ? "Acteur à profiler" : "Sujet"} : ${p.sujet}.`);
        if (cats(p).length) cadre.push(`Catégories : ${cats(p).map((c) => LIBELLES_CATEGORIES[c]).join(", ")}.`);
        if (p.region) cadre.push(`Zone : région ${p.region}${p.pays ? ` (${p.pays})` : ""}.`);
        else if (p.pays) cadre.push(`Zone : ${p.pays}.`);

        const liste = articles
            .map((a, i) => {
                const lieu = [a.flux.ville, a.flux.region, a.flux.pays].filter(Boolean).join(", ");
                const resume = texteSimple(a.resume ?? a.description).slice(0, 700);
                return `[${i + 1}] ${a.titre}\nSource : ${a.flux.nom}${lieu ? ` (${lieu})` : ""} – ${dateLongue(a.date_publication ?? a.createdAt)}${a.categorie ? ` – ${a.categorie}` : ""}\n${resume || "(pas de résumé)"}`;
            })
            .join("\n\n");

        const plan = rubriques.map((r, i) => `${i + 1}. ${r.titre} : ${r.consigne}`).join("\n");
        return `${cadre.join("\n")}

Rédige la note avec exactement ces rubriques, dans cet ordre et avec ces titres :
${plan}

Pour chaque rubrique, mets le texte suivi dans « paragraphes » et les énumérations dans « puces » (tableau vide si aucune).
« titre » : un titre précis pour la note (12 mots au plus). « resume » : l’essentiel en deux ou trois phrases.
Longueur visée : 600 à 1 000 mots au total.

Articles (${articles.length}) :

${liste}`;
    }

    /** Lit la réponse JSON ; si le modèle a renommé ou oublié une rubrique, on la remet à sa place. */
    private lire(texte: string, rubriques: Rubrique[]): ReponseCauri {
        let brut: Partial<ReponseCauri>;
        try {
            brut = JSON.parse(texte.slice(texte.indexOf("{"), texte.lastIndexOf("}") + 1));
        } catch {
            throw new Error("Le modèle a rendu une réponse illisible. Réessaie.");
        }
        const propre = (s: unknown) =>
            String(s ?? "")
                .replace(/\*\*?|__|^#+\s*/gm, "")
                .replace(/\s+/g, " ")
                .trim();
        const liste = (v: unknown) => (Array.isArray(v) ? v.map(propre).filter(Boolean) : []);
        const recues = (brut.rubriques ?? []).map((r) => ({ titre: propre(r?.titre), paragraphes: liste(r?.paragraphes), puces: liste(r?.puces) }));
        const ordonnees = rubriques.map((attendue, i) => {
            const r = recues.find((x) => cle(x.titre) === cle(attendue.titre)) ?? recues[i];
            return {
                titre: attendue.titre,
                paragraphes: r?.paragraphes.length || r?.puces.length ? r.paragraphes : ["Les articles de la période ne permettent pas de renseigner cette rubrique."],
                puces: r?.puces ?? [],
            };
        });
        return { titre: propre(brut.titre), resume: propre(brut.resume), rubriques: ordonnees };
    }

    private cites(r: ReponseCauri) {
        const nums = new Set<number>();
        const tout = [r.resume, ...r.rubriques.flatMap((x) => [...x.paragraphes, ...x.puces])].join(" ");
        for (const m of tout.matchAll(/\[([\d,\s–-]+)\]/g)) {
            for (const morceau of m[1].split(",")) {
                const [a, b] = morceau.split(/[–-]/).map((x) => parseInt(x, 10));
                if (Number.isFinite(a)) for (let k = a; k <= (Number.isFinite(b) ? Math.min(b, a + 30) : a); k++) nums.add(k);
            }
        }
        return nums;
    }

    async notifier(userId: string, id: string, titre: string, ok: boolean) {
        await push
            .sendToUser(userId, null, {
                title: ok ? "Ta note est prête" : "Cauri n’a pas pu rédiger ta note",
                body: titre,
                url: `/cauri?note=${id}`,
                tag: `cauri-${id}`,
            })
            .catch(() => 0);
    }
}

const cats = (p: Pick<ParamsNote, "categories" | "categorie">): Categorie[] =>
    p.categories?.length ? p.categories : p.categorie ? [p.categorie] : [];

const cle = (s: string) =>
    s
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]+/gi, " ")
        .trim()
        .toLowerCase();

const SELECTION = {
    id_note: true,
    modele_id: true,
    type_note: true,
    titre: true,
    params: true,
    statut: true,
    etape: true,
    progression: true,
    nb_articles: true,
    format: true,
    erreur: true,
    duree_ms: true,
    createdAt: true,
    fin_at: true,
    modele: { select: { nom: true } },
} as const;

/* ---------------------------------- File ---------------------------------- */

/**
 * Une note à la fois. Prise atomique (updateMany sur le statut) : si l'API tourne en plusieurs
 * exemplaires, une note n'est rédigée qu'une fois. Au démarrage, les notes restées « en cours »
 * (redémarrage pendant une rédaction) repassent en file.
 */
class FileCauri {
    private occupe = false;
    private minuterie: NodeJS.Timeout | null = null;
    private enCours: { id: string; ctrl: AbortController } | null = null;
    private service = new CauriService();

    async demarrer() {
        if (process.env.CAURI_ACTIF === "false") return;
        await db.noteCauri
            .updateMany({ where: { statut: "en_cours" }, data: { statut: "en_attente", etape: "Reprise après redémarrage", progression: 0 } })
            .catch(() => {});
        this.minuterie = setInterval(() => this.reveiller(), 15_000);
        this.minuterie.unref();
        this.reveiller();
        console.log(`[cauri] file démarrée (modèle ${CAURI_MODELE})`);
    }

    private derniereErreur = "";
    private signaler(e: unknown) {
        const code = (e as { code?: string }).code;
        const message =
            code === "P2021"
                ? "table notes_cauri absente : lance « npx prisma migrate deploy ». Nouvel essai dans 15 s."
                : e instanceof Error
                  ? e.message.split("\n").filter(Boolean).slice(-1)[0]
                  : String(e);
        // Le même message toutes les 15 s n'apporte rien : on ne le répète pas
        if (message !== this.derniereErreur) console.error(`[cauri] file en pause : ${message}`);
        this.derniereErreur = message;
    }

    annuler(id: string) {
        if (this.enCours?.id === id) this.enCours.ctrl.abort();
    }

    reveiller() {
        if (this.occupe) return;
        this.occupe = true;
        // Une erreur de la file (base injoignable, table absente…) ne doit jamais arrêter l'API
        void this.boucle()
            .catch((e: unknown) => this.signaler(e))
            .finally(() => {
                this.occupe = false;
            });
    }

    private async boucle() {
        for (;;) {
            const prochaine = await db.noteCauri.findFirst({ where: { statut: "en_attente" }, orderBy: { createdAt: "asc" }, select: { id_note: true } });
            if (!prochaine) return;
            // Modèle indisponible : on laisse la file en attente et on réessaie plus tard
            const etat = await etatOllama();
            if (!etat.joignable || !etat.modeleInstalle) {
                await db.noteCauri.updateMany({
                    where: { statut: "en_attente" },
                    data: { etape: etat.joignable ? "Le modèle est en cours d’installation" : "Cauri est momentanément indisponible" },
                });
                return;
            }
            const pris = await db.noteCauri.updateMany({
                where: { id_note: prochaine.id_note, statut: "en_attente" },
                data: { statut: "en_cours", debut_at: new Date(), etape: "Démarrage", progression: 2, erreur: null },
            });
            if (pris.count === 0) continue;
            await this.traiter(prochaine.id_note);
        }
    }

    private async traiter(id: string) {
        const ctrl = new AbortController();
        this.enCours = { id, ctrl };
        const debut = Date.now();
        let derniere = 0;
        const maj = async (etape: string, progression: number) => {
            // Au plus une écriture toutes les 2 s
            if (Date.now() - derniere < 2000 && progression < 90) return;
            derniere = Date.now();
            await db.noteCauri.updateMany({ where: { id_note: id, statut: "en_cours" }, data: { etape, progression } });
        };
        const note = await db.noteCauri.findUnique({ where: { id_note: id }, select: { user_id: true, titre: true } });
        try {
            const r = await this.service.rediger(id, ctrl.signal, maj);
            await db.noteCauri.updateMany({
                where: { id_note: id },
                data: {
                    statut: "terminee",
                    etape: "Prête",
                    titre: r.titre,
                    progression: 100,
                    texte: r.reponse as unknown as object,
                    contenu: new Uint8Array(r.contenu),
                    contenu_pdf: new Uint8Array(r.pdf),
                    contenu_docx: new Uint8Array(r.docx),
                    format: r.format,
                    nb_articles: r.nbArticles,
                    duree_ms: Date.now() - debut,
                    fin_at: new Date(),
                },
            });
            if (note) await this.service.notifier(note.user_id, id, r.titre, true);
        } catch (e) {
            if (ctrl.signal.aborted) return; // supprimée pendant la rédaction
            const message = e instanceof Error ? e.message : String(e);
            console.error(`[cauri] note ${id} :`, message);
            const lisible = /timeout|aborted/i.test(message)
                ? "La rédaction a pris trop de temps. Réduis la période ou le nombre de sources."
                : message.slice(0, 300);
            await db.noteCauri.updateMany({
                where: { id_note: id },
                data: { statut: "erreur", etape: "Échec", erreur: lisible, duree_ms: Date.now() - debut, fin_at: new Date() },
            });
            if (note) await this.service.notifier(note.user_id, id, note.titre, false);
        } finally {
            this.enCours = null;
        }
    }
}

export const cauriFile = new FileCauri();
