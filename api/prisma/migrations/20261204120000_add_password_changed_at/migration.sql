-- Date de la dernière réinitialisation du mot de passe (ferme les sessions plus anciennes)
ALTER TABLE "users" ADD COLUMN "password_changed_at" TIMESTAMP(3);
