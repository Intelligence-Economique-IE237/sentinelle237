-- Typographie des documents choisie par l'abonné
ALTER TABLE "users" ADD COLUMN "police_titres" TEXT;
ALTER TABLE "users" ADD COLUMN "police_texte" TEXT;

-- Support client dans l'application
CREATE TABLE "support_fils" (
    "id_fil" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'ouvert',
    "non_lus_client" INTEGER NOT NULL DEFAULT 0,
    "non_lus_support" INTEGER NOT NULL DEFAULT 0,
    "derniere_activite" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "support_fils_pkey" PRIMARY KEY ("id_fil")
);
CREATE UNIQUE INDEX "support_fils_user_id_key" ON "support_fils"("user_id");
CREATE INDEX "support_fils_statut_derniere_activite_idx" ON "support_fils"("statut", "derniere_activite");
ALTER TABLE "support_fils" ADD CONSTRAINT "support_fils_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id_user") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "support_messages" (
    "id_message" TEXT NOT NULL,
    "fil_id" TEXT NOT NULL,
    "auteur" TEXT NOT NULL,
    "auteur_id" TEXT,
    "texte" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "support_messages_pkey" PRIMARY KEY ("id_message")
);
CREATE INDEX "support_messages_fil_id_createdAt_idx" ON "support_messages"("fil_id", "createdAt");
ALTER TABLE "support_messages" ADD CONSTRAINT "support_messages_fil_id_fkey" FOREIGN KEY ("fil_id") REFERENCES "support_fils"("id_fil") ON DELETE CASCADE ON UPDATE CASCADE;
