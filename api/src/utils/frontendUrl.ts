/**
 * Adresse publique de l'application (le front), pour les liens envoyés par e-mail.
 * FRONTEND_URL si elle est définie, sinon la première origine de FRONTEND_ORIGINS.
 * À ne pas confondre avec APP_URL, qui est l'adresse de l'API.
 */
export function getFrontendUrl(): string {
  const explicit = process.env.FRONTEND_URL?.trim();
  const fromOrigins = (process.env.FRONTEND_ORIGINS ?? "").split(",")[0]?.trim();
  return (explicit || fromOrigins || "").replace(/\/+$/, "");
}
