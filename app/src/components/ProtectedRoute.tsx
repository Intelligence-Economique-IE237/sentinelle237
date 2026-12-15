import type { ReactNode } from "react"
import { Navigate } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import { Demarrage } from "@/components/v3/ui"

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()

  // Écran de démarrage pendant la restauration de session (cookie jwt) : pas de flash vers l'accueil
  if (isLoading) return <Demarrage />

  if (!isAuthenticated) {
    return <Navigate to="/bienvenue" replace />
  }

  return <>{children}</>
}
