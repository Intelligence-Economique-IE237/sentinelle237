import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import Login from './pages/Login'
import SignUp from './pages/SignUp'
import Account from './pages/Account'
import Feeds from './pages/Feeds'
import Dashboard from './pages/Dashboard'
import Admin from './pages/Admin'
import Recherche from './pages/Recherche'
import DueDiligence from './pages/DueDiligence'

// La cartographie embarque Cytoscape : chargée seulement quand on ouvre une investigation
const Investigation = lazy(() => import('./pages/Investigation'))
import UserDashboardView from './components/UserDashboardView'
import { AuthProvider } from './context/AuthContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import { GuideProvider } from './components/guide/GuideProvider'

import './App.css'

function App() {
    return (
        <AuthProvider>
          <GuideProvider>
            <Routes>
                <Route
                    path="/"
                    element={
                        <ProtectedRoute>
                            <Dashboard />
                        </ProtectedRoute>
                    }
                />
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<SignUp />} />
                <Route
                    path="/account"
                    element={
                        <ProtectedRoute>
                            <Account />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/dashboard"
                    element={
                        <ProtectedRoute>
                            <Dashboard />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/tableau-de-bord"
                    element={
                        <ProtectedRoute>
                            <UserDashboardView />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/dashboard/feeds"
                    element={
                        <ProtectedRoute>
                            <Feeds />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/recherche"
                    element={
                        <ProtectedRoute>
                            <Recherche />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/due-diligence"
                    element={
                        <ProtectedRoute>
                            <DueDiligence />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/due-diligence/:id"
                    element={
                        <ProtectedRoute>
                            <Suspense fallback={<div className="min-h-svh bg-m-bg" />}>
                                <Investigation />
                            </Suspense>
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/admin"
                    element={
                        <ProtectedRoute>
                            <Admin />
                        </ProtectedRoute>
                    }
                />
            </Routes>
          </GuideProvider>
        </AuthProvider>
    )
}

export default App
