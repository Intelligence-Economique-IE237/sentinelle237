-- CreateEnum
CREATE TYPE "DdEntiteType" AS ENUM ('personne', 'entreprise', 'organisation', 'lieu', 'email', 'telephone', 'site_web', 'document', 'article', 'autre');

-- CreateEnum
CREATE TYPE "DdRisque" AS ENUM ('aucun', 'faible', 'moyen', 'eleve');

-- CreateEnum
CREATE TYPE "DdConfiance" AS ENUM ('confirme', 'probable', 'a_verifier');

-- CreateTable
CREATE TABLE "dd_investigations" (
    "id_investigation" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT,
    "user_id" TEXT NOT NULL,
    "dossier_id" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dd_investigations_pkey" PRIMARY KEY ("id_investigation")
);

-- CreateTable
CREATE TABLE "dd_entites" (
    "id_entite" TEXT NOT NULL,
    "investigation_id" TEXT NOT NULL,
    "type" "DdEntiteType" NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "attributs" JSONB NOT NULL DEFAULT '{}',
    "risque" "DdRisque" NOT NULL DEFAULT 'aucun',
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "source" TEXT NOT NULL DEFAULT 'manuel',
    "source_id" TEXT,
    "pos_x" DOUBLE PRECISION,
    "pos_y" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dd_entites_pkey" PRIMARY KEY ("id_entite")
);

-- CreateTable
CREATE TABLE "dd_liens" (
    "id_lien" TEXT NOT NULL,
    "investigation_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "cible_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "description" TEXT,
    "confiance" "DdConfiance" NOT NULL DEFAULT 'probable',
    "origine" TEXT NOT NULL DEFAULT 'manuel',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dd_liens_pkey" PRIMARY KEY ("id_lien")
);

-- CreateIndex
CREATE UNIQUE INDEX "dd_investigations_user_id_nom_key" ON "dd_investigations"("user_id", "nom");

-- CreateIndex
CREATE INDEX "dd_entites_investigation_id_idx" ON "dd_entites"("investigation_id");

-- CreateIndex
CREATE UNIQUE INDEX "dd_entites_investigation_id_source_source_id_key" ON "dd_entites"("investigation_id", "source", "source_id");

-- CreateIndex
CREATE INDEX "dd_liens_investigation_id_idx" ON "dd_liens"("investigation_id");

-- CreateIndex
CREATE UNIQUE INDEX "dd_liens_source_id_cible_id_type_key" ON "dd_liens"("source_id", "cible_id", "type");

-- AddForeignKey
ALTER TABLE "dd_investigations" ADD CONSTRAINT "dd_investigations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id_user") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dd_investigations" ADD CONSTRAINT "dd_investigations_dossier_id_fkey" FOREIGN KEY ("dossier_id") REFERENCES "dossiers"("id_dossier") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dd_entites" ADD CONSTRAINT "dd_entites_investigation_id_fkey" FOREIGN KEY ("investigation_id") REFERENCES "dd_investigations"("id_investigation") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dd_liens" ADD CONSTRAINT "dd_liens_investigation_id_fkey" FOREIGN KEY ("investigation_id") REFERENCES "dd_investigations"("id_investigation") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dd_liens" ADD CONSTRAINT "dd_liens_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "dd_entites"("id_entite") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dd_liens" ADD CONSTRAINT "dd_liens_cible_id_fkey" FOREIGN KEY ("cible_id") REFERENCES "dd_entites"("id_entite") ON DELETE CASCADE ON UPDATE CASCADE;
