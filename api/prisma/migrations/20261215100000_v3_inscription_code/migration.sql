-- V3 : inscription par code e-mail, région et photo de profil (data URL WebP), couverture géographique des flux
ALTER TABLE "users" ADD COLUMN "region" TEXT;
ALTER TABLE "users" ADD COLUMN "avatar" TEXT;

ALTER TABLE "flux" ADD COLUMN "pays" TEXT;
ALTER TABLE "flux" ADD COLUMN "region" TEXT;
ALTER TABLE "flux" ADD COLUMN "ville" TEXT;

CREATE TABLE "signup_codes" (
    "mail" TEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "sent_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "signup_codes_pkey" PRIMARY KEY ("mail")
);
