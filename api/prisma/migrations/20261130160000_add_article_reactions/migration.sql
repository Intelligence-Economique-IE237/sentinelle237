-- Réactions explicites sur les articles et journal des signaux de lecture (recommandation)
CREATE TYPE "ReactionArticle" AS ENUM ('aime', 'pertinent', 'pas_interesse');
CREATE TYPE "TypeSignalArticle" AS ENUM ('ouverture', 'lecture', 'passe', 'partage', 'reaction');

ALTER TABLE "article_interactions" ADD COLUMN "reaction" "ReactionArticle",
ADD COLUMN "reaction_at" TIMESTAMP(3);

CREATE TABLE "article_signals" (
    "id_signal" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "article_id" TEXT NOT NULL,
    "type" "TypeSignalArticle" NOT NULL,
    "duree_ms" INTEGER,
    "valeur" TEXT,
    "source" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "article_signals_pkey" PRIMARY KEY ("id_signal")
);

CREATE INDEX "article_signals_user_id_createdAt_idx" ON "article_signals"("user_id", "createdAt");
CREATE INDEX "article_signals_article_id_idx" ON "article_signals"("article_id");

ALTER TABLE "article_signals" ADD CONSTRAINT "article_signals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id_user") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "article_signals" ADD CONSTRAINT "article_signals_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "articles"("id_article") ON DELETE CASCADE ON UPDATE CASCADE;
