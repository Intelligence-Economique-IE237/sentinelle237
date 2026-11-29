import { HttpException } from "../utils/HttpExceptions";

const { OPENCORPORATES_API_TOKEN } = process.env as Record<string, string | undefined>;
const BASE = (process.env.OPENCORPORATES_API_URL || "https://api.opencorporates.com/v0.4").replace(/\/+$/, "");

export type OcCompany = {
  name: string;
  company_number: string;
  jurisdiction_code: string;
  incorporation_date?: string | null;
  dissolution_date?: string | null;
  company_type?: string | null;
  current_status?: string | null;
  registered_address_in_full?: string | null;
  opencorporates_url?: string;
  officers?: { officer: OcOfficer }[];
};

export type OcOfficer = {
  id: number;
  name: string;
  position?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  inactive?: boolean;
  nationality?: string | null;
  occupation?: string | null;
  opencorporates_url?: string;
  company?: { name: string; company_number: string; jurisdiction_code: string; opencorporates_url?: string };
};

/** Client de l'API OpenCorporates (registres des sociétés, dirigeants). */
export class OpenCorporatesService {
  isConfigured() {
    return Boolean(OPENCORPORATES_API_TOKEN);
  }

  private async call<T>(path: string, params: Record<string, string> = {}): Promise<T> {
    if (!this.isConfigured()) {
      throw new HttpException(503, "OpenCorporates n'est pas configuré (variable OPENCORPORATES_API_TOKEN manquante)");
    }
    const qs = new URLSearchParams({ ...params, api_token: OPENCORPORATES_API_TOKEN as string });
    let res: Response;
    try {
      res = await fetch(`${BASE}${path}?${qs}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20000) });
    } catch (err) {
      throw new HttpException(502, `OpenCorporates injoignable : ${err instanceof Error ? err.message : err}`);
    }
    if (res.status === 401 || res.status === 403) throw new HttpException(502, "Jeton OpenCorporates refusé (vérifie OPENCORPORATES_API_TOKEN)");
    if (res.status === 429) throw new HttpException(429, "Quota OpenCorporates atteint, réessaie plus tard");
    if (res.status === 404) throw new HttpException(404, "Introuvable sur OpenCorporates");
    if (!res.ok) throw new HttpException(502, `OpenCorporates a répondu HTTP ${res.status}`);
    return (await res.json()) as T;
  }

  async searchCompanies(q: string): Promise<OcCompany[]> {
    const data = await this.call<{ results: { companies: { company: OcCompany }[] } }>("/companies/search", { q, per_page: "10" });
    return data.results?.companies?.map((c) => c.company) ?? [];
  }

  async searchOfficers(q: string): Promise<OcOfficer[]> {
    const data = await this.call<{ results: { officers: { officer: OcOfficer }[] } }>("/officers/search", { q, per_page: "10" });
    return data.results?.officers?.map((o) => o.officer) ?? [];
  }

  async getCompany(jurisdiction: string, number: string): Promise<OcCompany> {
    const data = await this.call<{ results: { company: OcCompany } }>(
      `/companies/${encodeURIComponent(jurisdiction)}/${encodeURIComponent(number)}`
    );
    return data.results.company;
  }

  async getOfficer(id: string): Promise<OcOfficer> {
    const data = await this.call<{ results: { officer: OcOfficer } }>(`/officers/${encodeURIComponent(id)}`);
    return data.results.officer;
  }
}
