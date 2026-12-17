import { Routes, Route } from 'react-router-dom'
import Login from './pages/Login'
import Bienvenue from './pages/Bienvenue'
import Profil from './pages/Profil'
import Cauri from './pages/Cauri'
import Aide from './pages/Aide'
import Abonnement from './pages/Abonnement'
import SignUp from './pages/SignUp'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Account from './pages/Account'
import Feeds from './pages/Feeds'
import Dashboard from './pages/Dashboard'
import Landing from './pages/Landing'
import { Racine } from './components/Racine'
import Admin from './pages/Admin'
import Recherche from './pages/Recherche'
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
                <Route path="/" element={<Racine />} />
                <Route path="/presentation" element={<Landing />} />
                <Route path="/bienvenue" element={<Bienvenue />} />
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<SignUp />} />
                <Route path="/mot-de-passe-oublie" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route
                    path="/abonnement"
                    element={
                        <ProtectedRoute>
                            <Abonnement />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/aide"
                    element={
                        <ProtectedRoute>
                            <Aide />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/cauri"
                    element={
                        <ProtectedRoute>
                            <Cauri />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/profil/*"
                    element={
                        <ProtectedRoute>
                            <Profil />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/account"
                    element={
                        <ProtectedRoute>
                            <Account />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/explorer"
                    element={
                        <ProtectedRoute>
                            <Dashboard />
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
