-- Les comptes gratuits existants reçoivent 14 jours d'essai à partir du déploiement :
-- personne ne perd Cauri ni les revues du jour au lendemain.
UPDATE "users" SET "offre" = 'essai', "offre_fin" = (NOW() AT TIME ZONE 'UTC') + INTERVAL '14 days'
WHERE "offre" = 'community' AND "role" <> 'admin';
