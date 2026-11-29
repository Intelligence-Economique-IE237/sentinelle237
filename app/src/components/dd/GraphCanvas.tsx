import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import cytoscape, { type Core, type ElementDefinition, type EventObject, type NodeSingular } from "cytoscape"
import fcose from "cytoscape-fcose"
import type { DdEntite, DdEntiteType, DdLien } from "@/lib/api/dueDiligence"
import { RISQUE_META, TYPE_META } from "./ddMeta"

cytoscape.use(fcose)

const INK = "#0f110f"
const LIME = "#d7f43a"

/** Icône lucide → image SVG utilisable par Cytoscape */
const ICONES: Record<string, string> = Object.fromEntries(
  (Object.keys(TYPE_META) as DdEntiteType[]).map((t) => {
    const svg = renderToStaticMarkup(createElement(TYPE_META[t].icon, { color: INK, size: 48, strokeWidth: 1.75 }))
    return [t, `data:image/svg+xml;utf8,${encodeURIComponent(svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'))}`]
  })
)

export type GraphSelection = { kind: "entite"; id: string } | { kind: "lien"; id: string } | null

export type GraphHandle = {
  fit: () => void
  relayout: () => void
  exportPng: () => string
  center: (id: string) => void
  viewportCenter: () => { x: number; y: number }
}

function truncate(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s
}

function toElements(entites: DdEntite[], liens: DdLien[]): ElementDefinition[] {
  return [
    ...entites.map<ElementDefinition>((e) => ({
      group: "nodes",
      data: {
        id: e.id_entite,
        label: truncate(e.label, e.type === "article" ? 48 : 36),
        type: e.type,
        couleur: TYPE_META[e.type].couleur,
        icone: ICONES[e.type],
        risque: e.risque,
        bordure: RISQUE_META[e.risque].couleur ?? "#ffffff",
      },
      position: e.pos_x != null && e.pos_y != null ? { x: e.pos_x, y: e.pos_y } : undefined,
    })),
    ...liens.map<ElementDefinition>((l) => ({
      group: "edges",
      data: { id: l.id_lien, source: l.source_id, target: l.cible_id, label: l.type, confiance: l.confiance },
    })),
  ]
}

const STYLE: cytoscape.StylesheetJson = [
  {
    selector: "node",
    style: {
      width: 46,
      height: 46,
      shape: "ellipse",
      "background-color": "data(couleur)",
      "background-image": "data(icone)",
      "background-width": "48%",
      "background-height": "48%",
      "border-width": 3,
      "border-color": "data(bordure)",
      label: "data(label)",
      "font-family": "Geist Variable, Geist, system-ui, sans-serif",
      "font-size": 11,
      "font-weight": 500,
      color: INK,
      "text-valign": "bottom",
      "text-margin-y": 6,
      "text-wrap": "wrap",
      "text-max-width": "130px",
      "text-background-color": "#ffffff",
      "text-background-opacity": 0.85,
      "text-background-padding": "2px",
      "text-background-shape": "roundrectangle",
      "overlay-opacity": 0,
    },
  },
  { selector: 'node[risque = "eleve"]', style: { "border-width": 5 } },
  { selector: 'node[type = "article"]', style: { width: 30, height: 30, "font-size": 9, "text-max-width": "150px", color: "#6b6b68" } },
  {
    selector: "node:selected",
    style: { "underlay-color": LIME, "underlay-opacity": 1, "underlay-padding": 7, "underlay-shape": "ellipse" },
  },
  { selector: "node.source-lien", style: { "underlay-color": INK, "underlay-opacity": 0.9, "underlay-padding": 6, "underlay-shape": "ellipse" } },
  {
    selector: "edge",
    style: {
      width: 1.6,
      "line-color": "#a7a7a2",
      "target-arrow-color": "#a7a7a2",
      "target-arrow-shape": "triangle",
      "arrow-scale": 0.9,
      "curve-style": "bezier",
      label: "data(label)",
      "font-family": "Geist Variable, Geist, system-ui, sans-serif",
      "font-size": 9,
      color: "#6b6b68",
      "text-rotation": "autorotate",
      "text-background-color": "#ffffff",
      "text-background-opacity": 0.9,
      "text-background-padding": "1px",
      "overlay-opacity": 0,
    },
  },
  { selector: 'edge[confiance = "confirme"]', style: { "line-color": "#6b6b68", "target-arrow-color": "#6b6b68", width: 2 } },
  { selector: 'edge[confiance = "a_verifier"]', style: { "line-style": "dashed", "line-dash-pattern": [6, 4] } },
  { selector: 'edge[label = "cité dans"]', style: { label: "", width: 1, "line-color": "#cfcfca", "target-arrow-shape": "none" } },
  { selector: "edge:selected", style: { "line-color": INK, "target-arrow-color": INK, width: 3, label: "data(label)" } },
  { selector: ".estompe", style: { opacity: 0.15 } },
  { selector: ".voisin", style: { opacity: 1 } },
]

const LAYOUT_FCOSE = {
  name: "fcose",
  quality: "proof",
  animate: true,
  animationDuration: 500,
  nodeRepulsion: 9000,
  idealEdgeLength: 140,
  nodeSeparation: 90,
  packComponents: true,
  randomize: true,
} as cytoscape.LayoutOptions

/**
 * Cartographie interactive. Les données viennent du parent ; ce composant
 * applique les changements par différence pour ne pas « sauter » à chaque mise à jour.
 */
export const GraphCanvas = forwardRef<
  GraphHandle,
  {
    entites: DdEntite[]
    liens: DdLien[]
    selection: GraphSelection
    onSelect: (s: GraphSelection) => void
    modeLien: boolean
    sourceLien: string | null
    onNodeTapEnModeLien: (id: string) => void
    onPositions: (positions: { id: string; x: number; y: number }[]) => void
    onContextMenu: (id: string, pos: { x: number; y: number }) => void
    filtre: string
  }
>(function GraphCanvas(props, ref) {
  const container = useRef<HTMLDivElement>(null)
  const cyRef = useRef<Core | null>(null)
  const latest = useRef(props)
  useLayoutEffect(() => {
    latest.current = props
  })
  const [pret, setPret] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  // Création unique de l'instance
  useEffect(() => {
    if (!container.current) return
    const cy = cytoscape({
      container: container.current,
      style: STYLE,
      minZoom: 0.15,
      maxZoom: 3,
      wheelSensitivity: 0.25,
      boxSelectionEnabled: false,
      selectionType: "single",
    })
    cyRef.current = cy

    const envoyerPositions = () => {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => {
        latest.current.onPositions(
          cy.nodes().map((n) => ({ id: n.id(), x: Math.round(n.position("x")), y: Math.round(n.position("y")) }))
        )
      }, 700)
    }

    cy.on("tap", "node", (e: EventObject) => {
      const id = (e.target as NodeSingular).id()
      if (latest.current.modeLien) latest.current.onNodeTapEnModeLien(id)
      else latest.current.onSelect({ kind: "entite", id })
    })
    cy.on("tap", "edge", (e: EventObject) => latest.current.onSelect({ kind: "lien", id: e.target.id() }))
    cy.on("tap", (e: EventObject) => {
      if (e.target === cy) latest.current.onSelect(null)
    })
    cy.on("cxttap", "node", (e: EventObject) => {
      const node = e.target as NodeSingular
      latest.current.onSelect({ kind: "entite", id: node.id() })
      latest.current.onContextMenu(node.id(), e.renderedPosition ?? node.renderedPosition())
    })
    cy.on("dragfree", "node", envoyerPositions)
    setPret(true)

    const ro = new ResizeObserver(() => cy.resize())
    ro.observe(container.current)
    return () => {
      ro.disconnect()
      window.clearTimeout(timer.current)
      cy.destroy()
      cyRef.current = null
    }
  }, [])

  // Synchronisation des données (ajouts, retraits, mises à jour)
  useEffect(() => {
    const cy = cyRef.current
    if (!cy || !pret) return
    const elements = toElements(props.entites, props.liens)
    const ids = new Set(elements.map((e) => e.data.id as string))
    const premierChargement = cy.elements().length === 0

    cy.batch(() => {
      cy.elements().forEach((el) => {
        if (!ids.has(el.id())) el.remove()
      })
      for (const def of elements) {
        const existing = cy.getElementById(def.data.id as string)
        if (existing.nonempty()) {
          existing.data(def.data)
        } else {
          if (def.group === "nodes" && !def.position) {
            // Nouvelle entité sans position : près d'un voisin déjà placé, sinon au centre de la vue
            const voisin = props.liens
              .filter((l) => l.source_id === def.data.id || l.cible_id === def.data.id)
              .map((l) => cy.getElementById(l.source_id === def.data.id ? l.cible_id : l.source_id))
              .find((n) => n.nonempty())
            const base = voisin
              ? voisin.position()
              : { x: (cy.width() / 2 - cy.pan().x) / cy.zoom(), y: (cy.height() / 2 - cy.pan().y) / cy.zoom() }
            def.position = { x: base.x + (Math.random() - 0.5) * 160, y: base.y + (Math.random() - 0.5) * 160 }
          }
          cy.add(def)
        }
      }
    })

    if (premierChargement && cy.nodes().length) {
      const sansPosition = props.entites.filter((e) => e.pos_x == null).length
      if (sansPosition > props.entites.length / 2 && props.entites.length > 1) {
        cy.layout({ ...LAYOUT_FCOSE, animate: false } as cytoscape.LayoutOptions).run()
        latest.current.onPositions(cy.nodes().map((n) => ({ id: n.id(), x: n.position("x"), y: n.position("y") })))
      }
      cy.fit(undefined, 60)
      if (cy.zoom() > 1.3) cy.zoom(1.3)
      cy.center()
    }
  }, [props.entites, props.liens, pret])

  // Sélection pilotée par le parent
  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return
    cy.elements().unselect()
    if (props.selection) cy.getElementById(props.selection.id).select()
  }, [props.selection, props.entites, props.liens])

  // Source du lien en cours de création
  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return
    cy.nodes().removeClass("source-lien")
    if (props.sourceLien) cy.getElementById(props.sourceLien).addClass("source-lien")
  }, [props.sourceLien, props.entites])

  // Filtre : estompe ce qui ne correspond pas (et garde les voisins directs visibles)
  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return
    const q = props.filtre.trim().toLowerCase()
    cy.batch(() => {
      cy.elements().removeClass("estompe voisin")
      if (!q) return
      const trouves = cy.nodes().filter((n) => String(n.data("label")).toLowerCase().includes(q))
      cy.elements().addClass("estompe")
      trouves.closedNeighborhood().removeClass("estompe").addClass("voisin")
    })
  }, [props.filtre, props.entites])

  useImperativeHandle(ref, () => ({
    fit: () => cyRef.current?.animate({ fit: { eles: cyRef.current.elements(), padding: 60 } }, { duration: 300 }),
    relayout: () => {
      const cy = cyRef.current
      if (!cy || cy.nodes().length < 2) return
      const layout = cy.layout(LAYOUT_FCOSE)
      layout.one("layoutstop", () =>
        latest.current.onPositions(cy.nodes().map((n) => ({ id: n.id(), x: Math.round(n.position("x")), y: Math.round(n.position("y")) })))
      )
      layout.run()
    },
    exportPng: () => cyRef.current?.png({ full: true, scale: 2, bg: "#ffffff", output: "base64uri" }) ?? "",
    center: (id: string) => {
      const n = cyRef.current?.getElementById(id)
      if (n?.nonempty()) cyRef.current?.animate({ center: { eles: n }, zoom: Math.max(cyRef.current.zoom(), 1) }, { duration: 300 })
    },
    viewportCenter: () => {
      const cy = cyRef.current
      if (!cy) return { x: 0, y: 0 }
      return { x: (cy.width() / 2 - cy.pan().x) / cy.zoom(), y: (cy.height() / 2 - cy.pan().y) / cy.zoom() }
    },
  }))

  // Cytoscape impose « position: relative » à son conteneur : on le place dans un calque absolu
  return (
    <div className="absolute inset-0">
      <div
        ref={container}
        role="application"
        aria-label="Cartographie des entités et de leurs liens"
        className="h-full w-full"
        onContextMenu={(e) => e.preventDefault()}
      />
    </div>
  )
})
