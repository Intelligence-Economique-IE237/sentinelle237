-- Annonces par blocs (texte, image, bouton, séparateur) et images hébergées pour les e-mails
ALTER TABLE "annonces" ADD COLUMN IF NOT EXISTS "blocs" JSONB;

CREATE TABLE IF NOT EXISTS "annonce_images" (
    "id_image" TEXT NOT NULL,
    "donnees" BYTEA NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'image/jpeg',
    "largeur" INTEGER NOT NULL,
    "hauteur" INTEGER NOT NULL,
    "taille" INTEGER NOT NULL,
    "nom" TEXT,
    "auteur_id" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "annonce_images_pkey" PRIMARY KEY ("id_image")
);
CREATE INDEX IF NOT EXISTS "annonce_images_createdAt_idx" ON "annonce_images"("createdAt");

-- Rappel de fin d'essai : envoyé une seule fois
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "rappel_essai_at" TIMESTAMP(3);
