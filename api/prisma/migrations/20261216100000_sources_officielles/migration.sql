-- Sources officielles et documents (PDF) collectés sans flux RSS
ALTER TABLE "flux" ADD COLUMN "officiel" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "flux" ADD COLUMN "organisme" TEXT;
ALTER TABLE "articles" ADD COLUMN "document" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "articles" ADD COLUMN "scanne" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "articles" ADD COLUMN "texte" TEXT;
