import React, { createContext, useContext, useEffect, useState } from 'react'

export const ACCENT_PRESETS = [
  {
    id: 'amber',
    name: 'Rapido Amber',
    tagline: 'Iconic School Transit Warmth',
    colorHex: '#f59e0b',
    borderHex: '#fbbf24',
    bgClass: 'bg-amber-500',
    ringClass: 'ring-amber-500',
    dotClass: 'bg-amber-500',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    id: 'noir',
    name: 'Uber Black',
    tagline: 'Clean Monochrome Minimalism',
    colorHex: '#111827',
    borderHex: '#374151',
    bgClass: 'bg-gray-900',
    ringClass: 'ring-gray-900',
    dotClass: 'bg-gray-900',
    badgeClass: 'bg-gray-100 text-gray-800 border-gray-300',
  },
  {
    id: 'emerald',
    name: 'Live Emerald',
    tagline: 'Radiant Safe Arrival & Live Telemetry',
    colorHex: '#10b981',
    borderHex: '#34d399',
    bgClass: 'bg-emerald-600',
    ringClass: 'ring-emerald-500',
    dotClass: 'bg-emerald-500',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
]

const ThemeContext = createContext({
  accent: 'amber',
  setAccent: () => {},
  presets: ACCENT_PRESETS,
  currentPreset: ACCENT_PRESETS[0],
})

export const ThemeProvider = ({ children }) => {
  const [accent, setAccentState] = useState(() => {
    try {
      const saved = localStorage.getItem('saferide_accent_theme')
      if (saved && ACCENT_PRESETS.some((p) => p.id === saved)) return saved
    } catch {
      // Ignore
    }
    return 'amber'
  })

  const currentPreset =
    ACCENT_PRESETS.find((p) => p.id === accent) || ACCENT_PRESETS[0]

  useEffect(() => {
    try {
      localStorage.setItem('saferide_accent_theme', accent)
    } catch {
      // Ignore
    }

    if (typeof document !== 'undefined') {
      const root = document.documentElement
      root.style.setProperty('--map-route-color', currentPreset.colorHex)
      root.setAttribute('data-accent', accent)
    }
  }, [accent, currentPreset])

  const setAccent = (newAccent) => {
    if (ACCENT_PRESETS.some((p) => p.id === newAccent)) {
      setAccentState(newAccent)
    }
  }

  return (
    <ThemeContext.Provider
      value={{
        accent,
        setAccent,
        presets: ACCENT_PRESETS,
        currentPreset,
      }}
    >
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)
