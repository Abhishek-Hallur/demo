import React, { createContext, useContext, useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import { toast } from 'react-toastify'
import { useAuth } from './AuthContext'

// ─── Context ──────────────────────────────────────────────────────────────────

const SocketContext = createContext(null)

// Server URL — in production default to same-origin (undefined) unless VITE_SERVER_URL is set.
// In development, Vite proxies /socket.io or connects to localhost:5000.
const SERVER_URL =
  import.meta.env.VITE_SERVER_URL ||
  (import.meta.env.PROD ? undefined : 'http://localhost:5000')

// ─── Provider ─────────────────────────────────────────────────────────────────

export const SocketProvider = ({ children }) => {
  const { token, logout } = useAuth()
  const [socket, setSocket] = useState(null)

  useEffect(() => {
    if (!token) {
      setSocket(null)
      return
    }

    const newSocket = io(SERVER_URL, {
      auth: { token },
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 10000,
    })

    newSocket.on('connect', () => {
      console.log('Socket.IO connected:', newSocket.id)
    })

    newSocket.on('disconnect', (reason) => {
      console.warn('Socket.IO disconnected:', reason)
    })

    newSocket.on('connect_error', (err) => {
      const message = String(err?.message || '')
      console.error('Socket.IO connection error:', message)
      if (
        message.includes('Authentication required') ||
        message.includes('Invalid token')
      ) {
        newSocket.disconnect()
        logout()
        toast.error('Session expired, sign in again', {
          toastId: 'saferide-socket-auth-expired',
        })
      }
    })

    setSocket(newSocket)

    return () => {
      newSocket.disconnect()
    }
  }, [token, logout])

  return (
    <SocketContext.Provider value={socket}>
      {children}
    </SocketContext.Provider>
  )
}

// ─── Hooks ────────────────────────────────────────────────────────────────────

export const useSocket = () => {
  return useContext(SocketContext)
}

/**
 * Reactive hook that tracks whether the current Socket.IO client is connected.
 * Re-renders consumers whenever 'connect' or 'disconnect' events fire.
 */
export const useSocketConnected = () => {
  const socket = useSocket()
  const [isConnected, setIsConnected] = useState(Boolean(socket?.connected))

  useEffect(() => {
    if (!socket) {
      setIsConnected(false)
      return
    }

    setIsConnected(socket.connected)
    const handleConnect = () => setIsConnected(true)
    const handleDisconnect = () => setIsConnected(false)

    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)

    return () => {
      socket.off('connect', handleConnect)
      socket.off('disconnect', handleDisconnect)
    }
  }, [socket])

  return isConnected
}

export default SocketContext
