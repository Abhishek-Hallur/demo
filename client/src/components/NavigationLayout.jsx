import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bus,
  Shield,
  Navigation as NavigationIcon,
  Users,
  MapPin,
  Route as RouteIcon,
  AlertTriangle,
  History,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  User,
  Radio,
  ChevronRight,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useSocketConnected } from '../context/SocketContext'
import ProfileModal from './ProfileModal'

/**
 * Light-theme navigation layout — Uber/Rapido inspired.
 * White sidebar with gray-100 active items, gray-900 left border accent.
 */
const NavigationLayout = ({
  role = 'admin',
  title = '',
  subtitle = '',
  breadcrumbs = [],
  activeTab = '',
  onSelectTab = () => {},
  tabs = [],
  children,
}) => {
  const { user, logout } = useAuth()
  const isSocketConnected = useSocketConnected()
  const navigate = useNavigate()

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [profileModalOpen, setProfileModalOpen] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const roleLabel =
    role === 'admin'
      ? 'Administrator'
      : role === 'driver'
      ? 'Bus Driver'
      : role === 'parent'
      ? 'Parent Portal'
      : 'Console'

  const roleBadgeClasses =
    role === 'admin'
      ? 'bg-gray-100 text-gray-800 border-gray-300'
      : role === 'driver'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200'

  const userInitial = user?.name ? user.name.charAt(0).toUpperCase() : 'U'

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 flex flex-col md:flex-row antialiased">
      {/* ── Desktop Sidebar ───────────────────────────────────────────────── */}
      <aside className="hidden md:flex flex-col w-64 lg:w-72 shrink-0 bg-white border-r border-gray-200 select-none h-screen sticky top-0 z-30">
        {/* Brand Header */}
        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Bus className="w-5 h-5" strokeWidth={2.2} />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-gray-900">SafeRide</div>
              <div className="text-[11px] text-gray-400 font-medium">Child Safety Transit</div>
            </div>
          </div>

          {/* Socket indicator */}
          <div
            className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
              isSocketConnected
                ? 'bg-green-50 text-green-700 border-green-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
            title={isSocketConnected ? 'Live socket connected' : 'Reconnecting...'}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isSocketConnected ? 'bg-green-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            <span className="hidden xl:inline">{isSocketConnected ? 'Live' : 'Sync'}</span>
          </div>
        </div>

        {/* Role Badge */}
        <div className="px-4 py-2 border-b border-gray-100 flex items-center justify-between">
          <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border tracking-wide ${roleBadgeClasses}`}>
            {roleLabel}
          </span>
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            className="text-[11px] text-gray-400 hover:text-gray-700 transition-colors font-medium"
          >
            Profile
          </button>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main Navigation">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id
            const IconComponent = tab.icon || Radio
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left group min-h-[42px] ${
                  isActive
                    ? 'bg-gray-100 text-gray-900 font-semibold border-l-2 border-gray-900 pl-[10px]'
                    : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <IconComponent
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive ? 'text-gray-900' : 'text-gray-400 group-hover:text-gray-600'
                    }`}
                  />
                  <span className="truncate">{tab.label}</span>
                </div>
                {tab.badge !== undefined && tab.badge !== null && tab.badge > 0 ? (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      tab.badgeColor === 'red'
                        ? 'bg-red-100 text-red-700'
                        : tab.badgeColor === 'amber'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    {tab.badge}
                  </span>
                ) : null}
              </button>
            )
          })}
        </nav>

        {/* User Profile Footer */}
        <div className="p-4 border-t border-gray-100">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 border border-gray-200 mb-3">
            <div className="w-8 h-8 rounded-full bg-gray-900 text-white font-semibold text-xs flex items-center justify-center shrink-0">
              {userInitial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-gray-900 truncate">{user?.name || 'Authorized User'}</div>
              <div className="text-[11px] text-gray-400 truncate">{user?.email || ''}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-gray-600 hover:text-gray-900 bg-white hover:bg-gray-50 border border-gray-200 rounded-lg transition-colors min-h-[36px]"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Settings</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors min-h-[36px]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* ── Mobile Top Header ─────────────────────────────────────────────── */}
      <header className="md:hidden flex items-center justify-between px-4 py-3.5 bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 -ml-1 text-gray-500 hover:text-gray-900 rounded-lg min-w-[44px] min-h-[44px] flex items-center justify-center"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center">
              <Bus className="w-4 h-4" />
            </div>
            <span className="font-bold text-sm text-gray-900">SafeRide</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-lg border ${roleBadgeClasses}`}>
            {role}
          </span>
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            className="p-2 text-gray-500 hover:text-gray-900 rounded-lg min-w-[44px] min-h-[44px] flex items-center justify-center"
            aria-label="Account Settings"
          >
            <User className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ── Mobile Drawer ─────────────────────────────────────────────────── */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 md:hidden flex bg-black/40"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-72 max-w-[85vw] bg-white border-r border-gray-200 flex flex-col h-full shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center">
                  <Bus className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-gray-900">SafeRide</div>
                  <div className="text-[10px] text-gray-400">{roleLabel}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-gray-400 hover:text-gray-700 rounded-lg min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id
                const IconComponent = tab.icon || Radio
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(tab.id)
                      setMobileMenuOpen(false)
                    }}
                    className={`w-full flex items-center justify-between px-3 py-3 rounded-xl text-sm font-medium transition-colors text-left min-h-[46px] ${
                      isActive
                        ? 'bg-gray-100 text-gray-900 font-semibold'
                        : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <IconComponent className={`w-4 h-4 ${isActive ? 'text-gray-900' : 'text-gray-400'}`} />
                      <span>{tab.label}</span>
                    </div>
                    {tab.badge !== undefined && tab.badge > 0 && (
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                )
              })}
            </nav>

            <div className="p-4 border-t border-gray-100 space-y-3">
              <div className="text-xs font-semibold text-gray-900 truncate">{user?.name}</div>
              <div className="text-xs text-gray-400 truncate">{user?.email}</div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => { setMobileMenuOpen(false); setProfileModalOpen(true) }}
                  className="flex-1 py-2.5 text-xs font-medium text-gray-600 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg min-h-[44px] flex items-center justify-center"
                >
                  Settings
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex-1 py-2.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg min-h-[44px] flex items-center justify-center"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Main Content Canvas ───────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Top Header & Breadcrumb */}
        {(title || breadcrumbs.length > 0) && (
          <header className="px-5 sm:px-8 lg:px-10 pt-6 pb-5 border-b border-gray-100 bg-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
            <div>
              {breadcrumbs.length > 0 && (
                <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-gray-400 mb-1.5 font-medium flex-wrap">
                  {breadcrumbs.map((crumb, idx) => (
                    <React.Fragment key={crumb}>
                      {idx > 0 && <ChevronRight className="w-3 h-3 text-gray-300 shrink-0" />}
                      <span className={idx === breadcrumbs.length - 1 ? 'text-gray-700 font-semibold' : 'text-gray-400'}>
                        {crumb}
                      </span>
                    </React.Fragment>
                  ))}
                </nav>
              )}
              {title && <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">{title}</h1>}
              {subtitle && <p className="text-xs sm:text-sm text-gray-500 mt-1 max-w-3xl leading-relaxed">{subtitle}</p>}
            </div>
          </header>
        )}

        {/* Page Content */}
        <div className="flex-1 p-5 sm:p-8 lg:p-10 max-w-7xl w-full mx-auto">
          {children}
        </div>
      </main>

      {/* Profile Modal */}
      <ProfileModal isOpen={profileModalOpen} onClose={() => setProfileModalOpen(false)} />
    </div>
  )
}

export default NavigationLayout
