-- V3 : modèles (PDF ou Word) et revues de presse conservés en base, et non plus sur le disque du conteneur
ALTER TABLE "modeles_pdf" ADD COLUMN "type" TEXT NOT NULL DEFAULT 'pdf';
ALTER TABLE "modeles_pdf" ADD COLUMN "contenu" BYTEA;
ALTER TABLE "modeles_pdf" ADD COLUMN "taille" INTEGER;
ALTER TABLE "modeles_pdf" ADD COLUMN "type_note" TEXT NOT NULL DEFAULT 'revue_de_presse';
ALTER TABLE "modeles_pdf" ALTER COLUMN "chemin_fichier" DROP NOT NULL;

ALTER TABLE "revues_de_presse" ADD COLUMN "contenu" BYTEA;
ALTER TABLE "revues_de_presse" ADD COLUMN "format" TEXT NOT NULL DEFAULT 'pdf';
ALTER TABLE "revues_de_presse" ADD COLUMN "nb_articles" INTEGER;
ALTER TABLE "revues_de_presse" ALTER COLUMN "chemin_fichier" DROP NOT NULL;
