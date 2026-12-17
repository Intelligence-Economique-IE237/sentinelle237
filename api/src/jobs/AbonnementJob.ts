import cron from "node-cron";
import { envoyerRappelsFinEssai } from "../services/AbonnementService";

const { FIN_ESSAI_CRON } = process.env as { [key: string]: string };
let enCours = false;

/** Chaque matin (9 h, heure de Douala par défaut) : rappel aux comptes dont l'essai finit dans 3 jours. */
export function startAbonnementJobs() {
    const planning = FIN_ESSAI_CRON || "0 9 * * *";
    cron.schedule(
        planning,
        async () => {
            if (enCours) return;
            enCours = true;
            try {
                const r = await envoyerRappelsFinEssai();
                if (r.candidats > 0) console.log(`[fin-essai]: ${r.envoyes}/${r.candidats} rappels envoyés`);
            } catch (err) {
                console.error("[fin-essai]: erreur inattendue :", err);
            } finally {
                enCours = false;
            }
        },
        { timezone: process.env.FIN_ESSAI_TZ || "Africa/Douala" }
    );
    console.log(`[fin-essai]: planifié (${planning})`);
}
