import { sendArticleSignals, type ArticleSignal } from "@/lib/api/articles"
import { classementFor } from "@/lib/recoContext"

/**
 * File d'attente des signaux de lecture implicites (ouverture, temps de lecture, article passé, partage).
 * Envoyés par lots pour ne pas multiplier les requêtes ; vidés quand l'onglet passe en arrière-plan.
 * Ces données servent à entraîner le futur modèle de recommandation.
 */
const queue: ArticleSignal[] = []
let timer: ReturnType<typeof setTimeout> | null = null

function flush() {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  if (queue.length === 0) return
  const batch = queue.splice(0, 50)
  sendArticleSignals(batch).catch(() => {
    // Perte acceptable : signaux implicites, non critiques
  })
  if (queue.length > 0) flush()
}

export function trackSignal(signal: ArticleSignal) {
  queue.push({ ...signal, classement: signal.classement ?? classementFor(signal.article_id) })
  if (queue.length >= 20) return flush()
  if (!timer) timer = setTimeout(flush, 8000)
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush()
  })
}
