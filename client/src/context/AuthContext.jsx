import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'

// ─── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext(null)

// ─── Helper: decode JWT payload ──────────────────────────────────────────────

/**
 * Decode the payload portion of a JWT without verifying the signature.
 * Returns the parsed object or null on failure.
 */
const decodeJWT = (token) => {
  try {
    const base64Url = token.split('.')[1]
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    )
    return JSON.parse(jsonPayload)
  } catch {
    return null
  }
}

/**
 * Check whether a decoded JWT payload has expired.
 * Returns true if the token is still valid.
 */
const isTokenValid = (decoded) => {
  if (!decoded || !decoded.exp) return false
  return decoded.exp * 1000 > Date.now()
}

// ─── Provider ─────────────────────────────────────────────────────────────────

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(null)
  const [user, setUser] = useState(null) // Decoded JWT payload: { id, role, name, email }
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [loading, setLoading] = useState(true) // Initial hydration check

  // ── On mount: restore session from localStorage ───────────────────────────
  useEffect(() => {
    const storedToken = localStorage.getItem('saferide_token')
    if (storedToken) {
      const decoded = decodeJWT(storedToken)
      if (isTokenValid(decoded)) {
        setToken(storedToken)
        setUser(decoded)
        setIsAuthenticated(true)
        axios.defaults.headers.common['Authorization'] = `Bearer ${storedToken}`
      } else {
        localStorage.removeItem('saferide_token')
      }
    }
    setLoading(false)
  }, [])

  // ── Login ─────────────────────────────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    const response = await axios.post('/api/auth/login', { email, password })
    const { token: newToken } = response.data

    const decoded = decodeJWT(newToken)

    localStorage.setItem('saferide_token', newToken)
    axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`

    setToken(newToken)
    setUser(decoded)
    setIsAuthenticated(true)

    return decoded
  }, [])

  // ── Logout ────────────────────────────────────────────────────────────────
  const logout = useCallback(() => {
    localStorage.removeItem('saferide_token')
    delete axios.defaults.headers.common['Authorization']
    setToken(null)
    setUser(null)
    setIsAuthenticated(false)
  }, [])

  // ── Global 401 response interceptor ───────────────────────────────────────
  useEffect(() => {
    const interceptorId = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        const status = error?.response?.status
        const requestUrl = String(error?.config?.url || '')
        const isAuthEndpoint =
          requestUrl.includes('/api/auth/login') ||
          requestUrl.includes('/api/auth/register')

        if (status === 401 && !isAuthEndpoint) {
          const hadToken = Boolean(localStorage.getItem('saferide_token'))
          logout()
          if (hadToken) {
            toast.error('Session expired, sign in again', {
              toastId: 'saferide-session-expired',
            })
          }
        }
        return Promise.reject(error)
      }
    )

    return () => {
      axios.interceptors.response.eject(interceptorId)
    }
  }, [logout])

  const updateUser = useCallback((updatedFields) => {
    setUser((prev) => (prev ? { ...prev, ...updatedFields } : updatedFields))
  }, [])

  const value = {
    token,
    user,
    isAuthenticated,
    loading,
    login,
    logout,
    updateUser,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export default AuthContext
