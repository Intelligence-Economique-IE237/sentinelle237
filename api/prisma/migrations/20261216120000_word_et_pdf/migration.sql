-- Revues de presse et notes Cauri : toujours en Word et en PDF
ALTER TABLE "revues_de_presse" ADD COLUMN "contenu_pdf" BYTEA;
ALTER TABLE "revues_de_presse" ADD COLUMN "contenu_docx" BYTEA;
ALTER TABLE "notes_cauri" ADD COLUMN "contenu_pdf" BYTEA;
ALTER TABLE "notes_cauri" ADD COLUMN "contenu_docx" BYTEA;
