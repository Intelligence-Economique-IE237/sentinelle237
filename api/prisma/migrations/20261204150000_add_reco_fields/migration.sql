-- Recommandation : réinitialisation des préférences et provenance des signaux
ALTER TABLE "users" ADD COLUMN "reco_reset_at" TIMESTAMP(3);
ALTER TABLE "article_signals" ADD COLUMN "classement" TEXT;
CREATE INDEX "article_signals_createdAt_idx" ON "article_signals"("createdAt");
