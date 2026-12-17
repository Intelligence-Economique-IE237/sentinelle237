/** Tarifs et durées des formules (FCFA, par mois). Modifier ici, et dans app/src/lib/tarifs.ts pour l'affichage. */
export const TARIFS = {
    /** Abonnement individuel Plus */
    plusMensuel: 20000,
    /** Offre Organisation : prix par utilisateur, sans limite d'utilisateurs */
    organisationParUtilisateur: 15000,
    /** Durée de l'essai offert à l'inscription */
    essaiJours: 14,
} as const;
