-- Cauri IA : notes rédigées par le modèle local (file d'attente et résultat)
CREATE TABLE "notes_cauri" (
    "id_note" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "modele_id" TEXT,
    "type_note" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "params" JSONB NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'en_attente',
    "etape" TEXT,
    "progression" INTEGER NOT NULL DEFAULT 0,
    "nb_articles" INTEGER,
    "texte" JSONB,
    "contenu" BYTEA,
    "format" TEXT,
    "erreur" TEXT,
    "duree_ms" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "debut_at" TIMESTAMP(3),
    "fin_at" TIMESTAMP(3),
    CONSTRAINT "notes_cauri_pkey" PRIMARY KEY ("id_note")
);
CREATE INDEX "notes_cauri_user_id_createdAt_idx" ON "notes_cauri"("user_id", "createdAt");
CREATE INDEX "notes_cauri_statut_createdAt_idx" ON "notes_cauri"("statut", "createdAt");
ALTER TABLE "notes_cauri" ADD CONSTRAINT "notes_cauri_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id_user") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notes_cauri" ADD CONSTRAINT "notes_cauri_modele_id_fkey" FOREIGN KEY ("modele_id") REFERENCES "modeles_pdf"("id_modele") ON DELETE SET NULL ON UPDATE CASCADE;
