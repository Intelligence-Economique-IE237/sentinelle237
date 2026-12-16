-- Gestion des flux par l'admin (suspension, erreurs de collecte) et annonces à tous les utilisateurs
ALTER TABLE "flux" ADD COLUMN "actif" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "flux" ADD COLUMN "derniere_erreur" TEXT;
ALTER TABLE "flux" ADD COLUMN "derniere_erreur_at" TIMESTAMP(3);

CREATE TABLE "annonces" (
    "id_annonce" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "lien" TEXT,
    "audience" TEXT NOT NULL DEFAULT 'tous',
    "dans_app" BOOLEAN NOT NULL DEFAULT true,
    "push" BOOLEAN NOT NULL DEFAULT true,
    "email" BOOLEAN NOT NULL DEFAULT false,
    "statut" TEXT NOT NULL DEFAULT 'en_cours',
    "destinataires" INTEGER NOT NULL DEFAULT 0,
    "push_envoyes" INTEGER NOT NULL DEFAULT 0,
    "emails_envoyes" INTEGER NOT NULL DEFAULT 0,
    "auteur_id" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fin_at" TIMESTAMP(3),
    CONSTRAINT "annonces_pkey" PRIMARY KEY ("id_annonce")
);
CREATE INDEX "annonces_createdAt_idx" ON "annonces"("createdAt");
ALTER TABLE "annonces" ADD CONSTRAINT "annonces_auteur_id_fkey" FOREIGN KEY ("auteur_id") REFERENCES "users"("id_user") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "annonces_lues" (
    "annonce_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "annonces_lues_pkey" PRIMARY KEY ("annonce_id","user_id")
);
ALTER TABLE "annonces_lues" ADD CONSTRAINT "annonces_lues_annonce_id_fkey" FOREIGN KEY ("annonce_id") REFERENCES "annonces"("id_annonce") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "annonces_lues" ADD CONSTRAINT "annonces_lues_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id_user") ON DELETE CASCADE ON UPDATE CASCADE;
