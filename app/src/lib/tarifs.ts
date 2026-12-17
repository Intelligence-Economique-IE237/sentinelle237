/** Tarifs affichés (FCFA par mois). Les mêmes valeurs sont dans api/src/config/tarifs.ts. */
export const TARIFS = {
  plusMensuel: 20000,
  organisationParUtilisateur: 15000,
  essaiJours: 14,
} as const

export const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`
