-- Formules : Découverte (community), Essai, Plus, Organisation
ALTER TYPE "Offre" ADD VALUE IF NOT EXISTS 'essai';
ALTER TYPE "Offre" ADD VALUE IF NOT EXISTS 'plus';
ALTER TYPE "Offre" ADD VALUE IF NOT EXISTS 'organisation';

CREATE TABLE "organisations" (
    "id_organisation" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "abonnement_fin" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "organisations_pkey" PRIMARY KEY ("id_organisation")
);

ALTER TABLE "users" ADD COLUMN "offre_fin" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "organisation_id" TEXT;
ALTER TABLE "users" ADD CONSTRAINT "users_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id_organisation") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "users_organisation_id_idx" ON "users"("organisation_id");
