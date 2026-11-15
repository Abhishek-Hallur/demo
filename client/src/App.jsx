import React, { Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'

// ── Context providers ─────────────────────────────────────────────────────────
import { AuthProvider } from './context/AuthContext'
import { SocketProvider } from './context/SocketContext'
import { ThemeProvider } from './context/ThemeContext'

// ── Route guard & Error boundary ──────────────────────────────────────────────
import ProtectedRoute from './components/ProtectedRoute'
import ErrorBoundary from './components/ErrorBoundary'

// ── Lazy-loaded Pages ─────────────────────────────────────────────────────────
const Landing = lazy(() => import('./pages/Landing'))
const Login = lazy(() => import('./pages/Login'))
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'))
const DriverDashboard = lazy(() => import('./pages/driver/Dashboard'))
const ParentDashboard = lazy(() => import('./pages/parent/Dashboard'))

const RouteFallback = () => (
  <div className="min-h-screen bg-gray-50 flex items-center justify-center">
    <div className="text-gray-400 text-sm font-medium">Loading SafeRide...</div>
  </div>
)

/**
 * App — root component.
 *
 * Route structure:
 *   /              → Landing page (public)
 *   /login         → Login page (public)
 *   /admin/*       → Admin dashboard (requires role=admin)
 *   /driver/*      → Driver dashboard (requires role=driver)
 *   /parent/*      → Parent dashboard (requires role=parent)
 */
function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <SocketProvider>
            <ErrorBoundary>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  <Route path="/" element={<Landing />} />
                  <Route path="/login" element={<Login />} />

                  <Route
                    path="/admin/*"
                    element={
                      <ProtectedRoute allowedRole="admin">
                        <AdminDashboard />
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/driver/*"
                    element={
                      <ProtectedRoute allowedRole="driver">
                        <DriverDashboard />
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/parent/*"
                    element={
                      <ProtectedRoute allowedRole="parent">
                        <ParentDashboard />
                      </ProtectedRoute>
                    }
                  />

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>

            <ToastContainer
              position="top-right"
              autoClose={4000}
              hideProgressBar={false}
              newestOnTop
              closeOnClick
              pauseOnFocusLoss
              draggable
              pauseOnHover
              theme="light"
            />
          </SocketProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}

export default App
