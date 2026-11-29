import { HttpException } from "../utils/HttpExceptions";

const { OPENSANCTIONS_API_KEY, OPENSANCTIONS_API_URL, OPENSANCTIONS_DATASET } = process.env as Record<string, string | undefined>;
// API publique, ou instance « yente » auto-hébergée (gratuite pour un usage non commercial)
const BASE = (OPENSANCTIONS_API_URL || "https://api.opensanctions.org").replace(/\/+$/, "");
// Collection interrogée : « default » (sanctions + PPE + criminalité…), ou « sanctions », « peps »…
const DATASET = (OPENSANCTIONS_DATASET || "default").replace(/[^a-z0-9_]/gi, "");

export type OsEntity = {
  id: string;
  caption?: string;
  schema: string;
  properties: Record<string, unknown[]>;
  datasets?: string[];
  score?: number;
  match?: boolean;
};

/** Client de l'API OpenSanctions (sanctions, personnes politiquement exposées, liens d'affaires). */
export class OpenSanctionsService {
  isConfigured() {
    // Clé requise pour l'API publique ; une instance « yente » auto-hébergée peut s'en passer
    return Boolean(OPENSANCTIONS_API_KEY || OPENSANCTIONS_API_URL);
  }

  private async call<T>(path: string, init?: RequestInit): Promise<T> {
    if (!this.isConfigured()) {
      throw new HttpException(503, "OpenSanctions n'est pas configuré (OPENSANCTIONS_API_URL ou OPENSANCTIONS_API_KEY manquante)");
    }
    let res: Response;
    try {
      res = await fetch(`${BASE}${path}`, {
        ...init,
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          ...(OPENSANCTIONS_API_KEY ? { Authorization: `ApiKey ${OPENSANCTIONS_API_KEY}` } : {}),
        },
        signal: AbortSignal.timeout(20000),
      });
    } catch (err) {
      throw new HttpException(502, `OpenSanctions injoignable : ${err instanceof Error ? err.message : err}`);
    }
    if (res.status === 401 || res.status === 403) throw new HttpException(502, "Clé OpenSanctions refusée (vérifie OPENSANCTIONS_API_KEY)");
    if (res.status === 503) throw new HttpException(503, "Base OpenSanctions en cours d'indexation, réessaie dans quelques minutes");
    if (res.status === 429) throw new HttpException(429, "Quota OpenSanctions atteint, réessaie plus tard");
    if (res.status === 404) throw new HttpException(404, "Entité introuvable sur OpenSanctions");
    if (!res.ok) throw new HttpException(502, `OpenSanctions a répondu HTTP ${res.status}`);
    return (await res.json()) as T;
  }

  /** Recherche par l'exemple (/match) : plus précise que la recherche plein texte pour du filtrage. */
  async match(params: { name: string; schema: string; country?: string; birthDate?: string }): Promise<OsEntity[]> {
    const properties: Record<string, string[]> = { name: [params.name] };
    if (params.country) properties.country = [params.country];
    if (params.birthDate) properties.birthDate = [params.birthDate];
    const data = await this.call<{ responses: Record<string, { results: OsEntity[] }> }>(
      `/match/${DATASET}?algorithm=best&limit=10`,
      { method: "POST", body: JSON.stringify({ queries: { q: { schema: params.schema, properties } } }) }
    );
    return data.responses?.q?.results ?? [];
  }

  /** Fiche complète, avec les entités liées imbriquées (propriété, direction, famille…). */
  async getEntity(id: string): Promise<OsEntity> {
    return await this.call<OsEntity>(`/entities/${encodeURIComponent(id)}?nested=true`);
  }
}
