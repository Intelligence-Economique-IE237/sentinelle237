import express from "express";
import type { Request, Response, NextFunction } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { connectToDB } from "./config/db";
import { AppRoutes } from "./routes/AppRoutes";
import ErrorHandler from "./middlewares/ErrorHandler";
import { getFrontendUrl } from "./utils/frontendUrl";
import { HttpException } from "./utils/HttpExceptions";
import { startFluxRefreshJob } from "./jobs/FluxRefreshJob";
import { startAlerteJobs } from "./jobs/AlerteJob";
import { startDashboardJobs } from "./jobs/DashboardJob";
import { startAbonnementJobs } from "./jobs/AbonnementJob";
import { mlInferenceService } from "./services/MLInferenceService";
import { cauriFile } from "./services/cauri/CauriService";
import { demarrerRattrapageClassement } from "./services/ClassementRattrapage";

// Une promesse rejetée oubliée dans une tâche de fond ne doit pas faire redémarrer l'API en boucle
process.on("unhandledRejection", (raison) => {
  console.error("[api] promesse rejetée non gérée :", raison instanceof Error ? raison.message : raison);
});


const app = express();
// Nombre de proxys devant l'API (Coolify/Traefik = 1, + Cloudflare = 2), pour lire la vraie IP du visiteur
const trustProxy = process.env.TRUST_PROXY ?? "1";
app.set("trust proxy", /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy === "true" ? true : trustProxy);

const { FRONTEND_ORIGINS } = process.env as { [key: string]: string };
const allowedOrigins = (FRONTEND_ORIGINS || "").split(",").map((o) => o.trim());

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use("/api", AppRoutes);

// Anciens liens de réinitialisation envoyés avec l'adresse de l'API : on renvoie vers la page de l'app
app.get("/reset-password", (req: Request, res: Response) => {
  const token = typeof req.query.token === "string" ? req.query.token : "";
  const target = `${getFrontendUrl()}/reset-password${token ? `?token=${encodeURIComponent(token)}` : ""}`;
  res.redirect(302, target);
});

app.use((_req: Request, _res: Response, next: NextFunction) => {
  next(new HttpException(404, "Route not found"));
});

app.use(ErrorHandler);

export { app };

if (require.main === module) {
  const initializeApp = async () => {
    try {
      app.listen(process.env.PORT || 3000, () => {
        console.log(`[server]: server is running on port ${process.env.PORT || 3000}`);
      });
      await connectToDB();
      await mlInferenceService.init();
      startFluxRefreshJob();
      startAlerteJobs();
      startDashboardJobs();
      startAbonnementJobs();
      await cauriFile.demarrer();
      demarrerRattrapageClassement();
    } catch (err) {
      console.error(err);
      process.exit(1);
    }
  };
  initializeApp();
}
