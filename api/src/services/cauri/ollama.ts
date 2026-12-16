/**
 * Client Ollama minimal : le modèle tourne sur le serveur (service Coolify « cauri-ollama »),
 * aucune donnée ne sort de l'infrastructure.
 */
export const OLLAMA_URL = (process.env.OLLAMA_URL || "http://cauri-ollama:11434").replace(/\/+$/, "");
export const CAURI_MODELE = process.env.CAURI_MODELE || "gemma4:26b";
/** Contexte : 16 384 jetons suffisent pour ~30 articles résumés et la note. */
const NUM_CTX = Number(process.env.CAURI_CONTEXTE) || 16384;
const DELAI_MAX_MS = (Number(process.env.CAURI_DELAI_MINUTES) || 25) * 60_000;

export type EtatOllama = { joignable: boolean; modeleInstalle: boolean; modele: string; version?: string; charge?: boolean };

export async function etatOllama(): Promise<EtatOllama> {
    const etat: EtatOllama = { joignable: false, modeleInstalle: false, modele: CAURI_MODELE };
    try {
        const signal = AbortSignal.timeout(4000);
        const [tags, version, ps] = await Promise.all([
            fetch(`${OLLAMA_URL}/api/tags`, { signal }).then((r) => r.json() as Promise<{ models?: { name: string; model?: string }[] }>),
            fetch(`${OLLAMA_URL}/api/version`, { signal }).then((r) => r.json() as Promise<{ version?: string }>).catch(() => ({ version: undefined })),
            fetch(`${OLLAMA_URL}/api/ps`, { signal }).then((r) => r.json() as Promise<{ models?: { name: string }[] }>).catch(() => ({ models: [] })),
        ]);
        etat.joignable = true;
        etat.version = version.version;
        const nom = (n: string) => (n.includes(":") ? n : `${n}:latest`);
        etat.modeleInstalle = (tags.models ?? []).some((m) => nom(m.name) === nom(CAURI_MODELE) || nom(m.model ?? "") === nom(CAURI_MODELE));
        etat.charge = (ps.models ?? []).some((m) => nom(m.name) === nom(CAURI_MODELE));
    } catch {
        /* service absent ou arrêté */
    }
    return etat;
}

/**
 * Génération en flux : `surJeton` reçoit le nombre de jetons produits (pour la progression).
 * La réponse suit le schéma JSON donné (sortie structurée d'Ollama).
 */
export async function generer(params: {
    systeme: string;
    prompt: string;
    schema: object;
    surJeton?: (n: number) => void;
    signal?: AbortSignal;
}): Promise<{ texte: string; jetonsEntree: number; jetonsSortie: number }> {
    const signaux = [AbortSignal.timeout(DELAI_MAX_MS), ...(params.signal ? [params.signal] : [])];
    const rep = await fetch(`${OLLAMA_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.any(signaux),
        body: JSON.stringify({
            model: CAURI_MODELE,
            stream: true,
            format: params.schema,
            keep_alive: process.env.CAURI_GARDER_EN_MEMOIRE || "15m",
            messages: [
                { role: "system", content: params.systeme },
                { role: "user", content: params.prompt },
            ],
            options: { num_ctx: NUM_CTX, temperature: 0.3, top_p: 0.9, repeat_penalty: 1.05, num_predict: 3000 },
        }),
    });
    if (!rep.ok || !rep.body) {
        const detail = await rep.text().catch(() => "");
        if (rep.status === 404) throw new Error(`Modèle ${CAURI_MODELE} absent du serveur Ollama. ${detail}`.trim());
        throw new Error(`Ollama a répondu ${rep.status}. ${detail.slice(0, 300)}`.trim());
    }

    let texte = "";
    let n = 0;
    let jetonsEntree = 0;
    let jetonsSortie = 0;
    let reste = "";
    const lecteur = rep.body.getReader();
    const dec = new TextDecoder();
    for (;;) {
        const { value, done } = await lecteur.read();
        if (done) break;
        reste += dec.decode(value, { stream: true });
        const lignes = reste.split("\n");
        reste = lignes.pop() ?? "";
        for (const l of lignes) {
            if (!l.trim()) continue;
            const m = JSON.parse(l) as {
                message?: { content?: string };
                done?: boolean;
                error?: string;
                prompt_eval_count?: number;
                eval_count?: number;
            };
            if (m.error) throw new Error(m.error);
            if (m.message?.content) {
                texte += m.message.content;
                n++;
                if (n % 20 === 0) params.surJeton?.(n);
            }
            if (m.done) {
                jetonsEntree = m.prompt_eval_count ?? 0;
                jetonsSortie = m.eval_count ?? n;
            }
        }
    }
    return { texte, jetonsEntree, jetonsSortie };
}
