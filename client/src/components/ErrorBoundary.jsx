import React from 'react'
import { AlertTriangle, RotateCw, LogIn } from 'lucide-react'

/**
 * ErrorBoundary — catches unexpected render/lifecycle exceptions across routes
 * and presents a calm dark-ink recovery screen.
 */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, errorMessage: '' }
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected interface error occurred',
    }
  }

  componentDidCatch(error, info) {
    console.error('SafeRide UI error boundary caught:', error, info)
  }

  handleReload = () => {
    window.location.reload()
  }

  handleReturnToLogin = () => {
    this.setState({ hasError: false, errorMessage: '' })
    window.location.assign('/login')
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-navy-deep text-slate-100 flex items-center justify-center p-6 selection:bg-teal-500/30">
          <div className="max-w-md w-full bg-navy-surface border border-white/[0.08] rounded-3xl p-8 space-y-5 shadow-modal">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
                <AlertTriangle className="w-6 h-6" strokeWidth={1.8} />
              </div>
              <div>
                <h1 className="text-lg font-bold text-white tracking-tight">Something went wrong</h1>
                <p className="text-xs text-slate-400">SafeRide interface recovery</p>
              </div>
            </div>

            <p className="text-xs text-slate-300 bg-navy-deep border border-white/[0.08] rounded-xl px-4 py-3 font-mono break-words leading-relaxed">
              {this.state.errorMessage}
            </p>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold transition-all shadow-subtle hover:shadow-card active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
              >
                <RotateCw className="w-4 h-4" />
                <span>Reload page</span>
              </button>
              <button
                type="button"
                onClick={this.handleReturnToLogin}
                className="flex-1 inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-slate-200 text-xs sm:text-sm font-semibold transition-all active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
              >
                <LogIn className="w-4 h-4" />
                <span>Return to login</span>
              </button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary
