-- Retrait du module Due diligence (déplacé dans une webapp séparée)
DROP TABLE IF EXISTS "dd_liens";
DROP TABLE IF EXISTS "dd_entites";
DROP TABLE IF EXISTS "dd_investigations";
DROP TYPE IF EXISTS "DdEntiteType";
DROP TYPE IF EXISTS "DdRisque";
DROP TYPE IF EXISTS "DdConfiance";
