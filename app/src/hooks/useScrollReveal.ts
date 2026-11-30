import { useEffect, type RefObject } from "react"

/**
 * Fait apparaître en douceur les éléments `.m-scroll-reveal` d'un conteneur
 * quand ils entrent dans l'écran (une seule fois). Les éléments ajoutés plus tard
 * (défilement infini, changement de vue) sont pris en compte automatiquement.
 * Sans animation si l'utilisateur les a limitées (géré en CSS).
 */
export function useScrollReveal(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current
    if (!root || typeof IntersectionObserver === "undefined") return

    const observer = new IntersectionObserver(
      (entries) => {
        const entering = entries.filter((e) => e.isIntersecting)
        entering.forEach((entry, i) => {
          const el = entry.target as HTMLElement
          // Léger décalage entre les éléments qui apparaissent ensemble
          el.style.setProperty("--m-reveal-delay", `${Math.min(i, 6) * 70}ms`)
          // Attribut (et non classe) : React ne l'efface pas quand il met à jour className
          el.setAttribute("data-in", "")
          observer.unobserve(el)
        })
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.06 }
    )

    const watch = (scope: ParentNode) => {
      scope.querySelectorAll<HTMLElement>(".m-scroll-reveal:not([data-in])").forEach((el) => observer.observe(el))
    }
    watch(root)

    const mutations = new MutationObserver((records) => {
      for (const r of records) {
        r.addedNodes.forEach((node) => {
          if (!(node instanceof HTMLElement)) return
          if (node.matches(".m-scroll-reveal:not([data-in])")) observer.observe(node)
          watch(node)
        })
      }
    })
    mutations.observe(root, { childList: true, subtree: true })

    return () => {
      observer.disconnect()
      mutations.disconnect()
    }
  }, [rootRef])
}
