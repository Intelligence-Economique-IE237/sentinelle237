import { Router } from "express";
import { UserRoutes } from "./UserRoutes";
import { AuthRoutes } from "./AuthRoutes";
import { TotpRoutes } from "./TotpRoutes";
import { FluxRoutes } from "./FluxRoutes";
import { AlerteRoutes } from "./AlerteRoutes";
import { DossierRoutes } from "./DossierRoutes";
import { CategorieFluxRoutes } from "./CategorieFluxRoutes";
import { DashboardRoutes } from "./DashboardRoutes";
import { ArticleRoutes } from "./ArticleRoutes";
import { RechercheAvanceeRoutes } from "./RechercheAvanceeRoutes";
import { MLRoutes } from "./MLRoutes";
import { RevueRoutes } from "./RevueRoutes";
import { CauriRoutes } from "./CauriRoutes";
import { AnnonceRoutes, ImagesPubliquesRoutes } from "./AnnonceRoutes";
import { SupportRoutes } from "./SupportRoutes";
import { AbonnementRoutes } from "./AbonnementRoutes";
import { PushRoutes } from "./PushRoutes";
import { AdminRoutes } from "./AdminRoutes";
import { RecoRoutes } from "./RecoRoutes";
import Auth from "../middlewares/Auth";

const router = Router();
const authMiddleware = new Auth();

router.use("/auth", AuthRoutes);
// Public : images insérées dans les e-mails d'annonce
router.use("/images", ImagesPubliquesRoutes);
router.use("/users", authMiddleware.verifyToken, UserRoutes);
router.use("/totp", authMiddleware.verifyToken, TotpRoutes);
router.use("/flux", authMiddleware.verifyToken, FluxRoutes);
router.use("/categories-flux", authMiddleware.verifyToken, CategorieFluxRoutes);
router.use("/alertes", authMiddleware.verifyToken, AlerteRoutes);
router.use("/dossiers", authMiddleware.verifyToken, DossierRoutes);
router.use("/dashboard", authMiddleware.verifyToken, DashboardRoutes);
router.use("/articles", authMiddleware.verifyToken, ArticleRoutes);
router.use("/recherche-avancee", authMiddleware.verifyToken, RechercheAvanceeRoutes);
router.use("/ml", authMiddleware.verifyToken, MLRoutes);
router.use("/revues", authMiddleware.verifyToken, RevueRoutes);
router.use("/cauri", authMiddleware.verifyToken, CauriRoutes);
router.use("/annonces", authMiddleware.verifyToken, AnnonceRoutes);
router.use("/support", authMiddleware.verifyToken, SupportRoutes);
router.use("/abonnement", authMiddleware.verifyToken, AbonnementRoutes);
router.use("/push", authMiddleware.verifyToken, PushRoutes);
router.use("/admin", authMiddleware.verifyToken, AdminRoutes);
router.use("/recommandations", authMiddleware.verifyToken, RecoRoutes);

export { router as AppRoutes };