-- V3 : fonction et organisation affichées sur le profil
ALTER TABLE "users" ADD COLUMN "fonction" TEXT;
ALTER TABLE "users" ADD COLUMN "organisation" TEXT;
