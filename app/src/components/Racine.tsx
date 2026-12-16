import { Navigate } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import { Demarrage } from "@/components/v3/ui"
import Dashboard from "@/pages/Dashboard"
import Landing from "@/pages/Landing"

/**
 * « / » : le tableau de bord pour un abonné connecté, la landing pour un visiteur.
 * L'application installée sur téléphone garde son écran Bienvenue (pas de page marketing dans l'app).
 */
export function Racine() {
  const { isAuthenticated, isLoading } = useAuth()
  if (isLoading) return <Demarrage />
  if (isAuthenticated) return <Dashboard />
  const installee = window.matchMedia("(display-mode: standalone)").matches
  if (installee && !window.matchMedia("(min-width: 1024px)").matches) return <Navigate to="/bienvenue" replace />
  return <Landing />
}
