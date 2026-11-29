import type { Response, NextFunction } from "express";
import type { AuthRequest } from "../middlewares/Auth";
import DueDiligenceService from "../services/DueDiligenceService";
import { HttpException } from "../utils/HttpExceptions";

const service = new DueDiligenceService();

type Handler = (userId: string, req: AuthRequest) => Promise<unknown>;

/** Enveloppe commune : utilisateur requis, réponse JSON, erreurs vers le gestionnaire global. */
function handle(fn: Handler, status = 200) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new HttpException(401, "Unauthorized");
      const result = await fn(req.user.id_user, req);
      if (result === undefined) res.sendStatus(204);
      else res.status(status).json(result);
    } catch (err) {
      next(err);
    }
  };
}

const p = (req: AuthRequest, key: string) => req.params[key] as string;

export default class DueDiligenceController {
  disponibilites = handle(async () => service.disponibilites());

  listInvestigations = handle(async (u) => ({ investigations: await service.listInvestigations(u) }));
  createInvestigation = handle(async (u, req) => ({ investigation: await service.createInvestigation(u, req.body) }), 201);
  getInvestigation = handle(async (u, req) => ({ investigation: await service.getInvestigation(u, p(req, "id")) }));
  updateInvestigation = handle(async (u, req) => ({ investigation: await service.updateInvestigation(u, p(req, "id"), req.body) }));
  deleteInvestigation = handle(async (u, req) => {
    await service.deleteInvestigation(u, p(req, "id"));
  });

  createEntite = handle(async (u, req) => service.createEntite(u, p(req, "id"), req.body), 201);
  savePositions = handle(async (u, req) => {
    await service.savePositions(u, p(req, "id"), req.body);
  });
  createLien = handle(async (u, req) => service.createLien(u, p(req, "id"), req.body), 201);

  updateEntite = handle(async (u, req) => service.updateEntite(u, p(req, "id"), req.body));
  deleteEntite = handle(async (u, req) => service.deleteEntite(u, p(req, "id")));
  updateLien = handle(async (u, req) => service.updateLien(u, p(req, "id"), req.body));
  deleteLien = handle(async (u, req) => service.deleteLien(u, p(req, "id")));

  veille = handle(async (u, req) => service.transformationVeille(u, p(req, "id")));
  opensanctionsRecherche = handle(async (u, req) => service.opensanctionsRecherche(u, p(req, "id")));
  opensanctionsImporter = handle(async (u, req) => service.opensanctionsImporter(u, p(req, "id"), req.body));
  opensanctionsRelations = handle(async (u, req) => service.opensanctionsRelations(u, p(req, "id")));
  opencorporatesRecherche = handle(async (u, req) => service.opencorporatesRecherche(u, p(req, "id")));
  opencorporatesImporter = handle(async (u, req) => service.opencorporatesImporter(u, p(req, "id"), req.body));
  opencorporatesDirigeants = handle(async (u, req) => service.opencorporatesDirigeants(u, p(req, "id")));
}
