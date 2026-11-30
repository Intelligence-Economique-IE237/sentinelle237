import { Moon, Sun } from "lucide-react"
import { MIconButton } from "@/components/mira/mira"
import { useTheme } from "@/lib/theme"

/** Bouton rond de l'en-tête : bascule entre mode jour et mode nuit. */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolved, toggle } = useTheme()
  const toDark = resolved === "light"
  return (
    <MIconButton label={toDark ? "Passer en mode nuit" : "Passer en mode jour"} data-tour="theme-toggle" onClick={toggle} className={className}>
      {toDark ? <Moon /> : <Sun />}
    </MIconButton>
  )
}
