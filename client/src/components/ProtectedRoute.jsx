import React from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/**
 * ProtectedRoute — guards a route by authentication status and role.
 */
const ProtectedRoute = ({ allowedRole, children }) => {
  const { isAuthenticated, user, loading } = useAuth()

  // Wait for initial auth hydration from localStorage before making decisions
  if (loading) {
    return (
      <div className="min-h-screen bg-ink-bg flex items-center justify-center">
        <div className="text-ink-secondary text-sm font-mono">Loading SafeRide</div>
      </div>
    )
  }

  // Not logged in -> go to login page
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  // Logged in but wrong role -> redirect to their own dashboard
  if (user.role !== allowedRole) {
    return <Navigate to={`/${user.role}/dashboard`} replace />
  }

  return children
}

export default ProtectedRoute
