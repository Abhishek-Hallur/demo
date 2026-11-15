import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bus, Shield, MapPin, Bell, Users, ArrowRight, CheckCircle2, ChevronRight, Menu, X } from 'lucide-react'

/**
 * Landing page — Uber/Rapido/Linear-inspired clean minimal design.
 * Pure white background, amber accent, black CTAs, smooth animations.
 */
const Landing = () => {
  const navigate = useNavigate()
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const sectionsRef = useRef([])

  // Navbar shadow on scroll
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Scroll-reveal IntersectionObserver
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible')
          }
        })
      },
      { threshold: 0.12 }
    )
    document.querySelectorAll('.animate-on-scroll').forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  return (
    <div className="min-h-screen bg-white text-gray-900 overflow-x-hidden">
      {/* ── Navbar ───────────────────────────────────────────────────────── */}
      <nav
        className={`fixed top-0 inset-x-0 z-50 bg-white/95 backdrop-blur-sm transition-all duration-300 ${
          scrolled ? 'shadow-sm border-b border-gray-100' : ''
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500 flex items-center justify-center">
              <Bus className="w-5 h-5 text-white" strokeWidth={2.2} />
            </div>
            <span className="text-lg font-bold text-gray-900 tracking-tight">SafeRide</span>
          </div>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-gray-500">
            <a href="#how-it-works" className="hover:text-gray-900 transition-colors">How it works</a>
            <a href="#portals" className="hover:text-gray-900 transition-colors">Portals</a>
            <a href="#safety" className="hover:text-gray-900 transition-colors">Safety</a>
          </div>

          {/* CTA */}
          <div className="hidden md:flex items-center gap-3">
            <button
              onClick={() => navigate('/login')}
              className="h-9 px-5 bg-gray-900 text-white text-sm font-semibold rounded-xl hover:bg-gray-800 transition-colors"
            >
              Sign In
            </button>
          </div>

          {/* Mobile hamburger */}
          <button
            className="md:hidden p-2 text-gray-500 hover:text-gray-900"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileOpen && (
          <div className="md:hidden bg-white border-t border-gray-100 px-4 py-4 space-y-3">
            <a href="#how-it-works" onClick={() => setMobileOpen(false)} className="block text-sm font-medium text-gray-600 hover:text-gray-900 py-2">How it works</a>
            <a href="#portals" onClick={() => setMobileOpen(false)} className="block text-sm font-medium text-gray-600 hover:text-gray-900 py-2">Portals</a>
            <a href="#safety" onClick={() => setMobileOpen(false)} className="block text-sm font-medium text-gray-600 hover:text-gray-900 py-2">Safety</a>
            <button
              onClick={() => { setMobileOpen(false); navigate('/login') }}
              className="w-full h-11 bg-gray-900 text-white text-sm font-semibold rounded-xl hover:bg-gray-800 transition-colors mt-2"
            >
              Sign In
            </button>
          </div>
        )}
      </nav>

      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="pt-32 pb-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div>
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-full text-xs font-semibold text-amber-700 mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
              Live GPS Tracking
            </div>

            <h1 className="text-5xl sm:text-6xl font-extrabold text-gray-900 tracking-tight leading-[1.1] mb-6">
              Know exactly where your child's bus is.
            </h1>
            <p className="text-lg text-gray-500 leading-relaxed mb-8 max-w-lg">
              Real-time GPS tracking, instant alerts, and peace of mind — for every school day.
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => navigate('/login')}
                className="h-12 px-7 bg-gray-900 text-white font-semibold rounded-xl hover:bg-gray-800 transition-all hover:shadow-md flex items-center gap-2"
              >
                Get Started
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#how-it-works"
                className="h-12 px-7 bg-white text-gray-900 font-semibold rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors flex items-center gap-2"
              >
                Watch how it works
              </a>
            </div>

            {/* Trust signals */}
            <div className="mt-10 flex flex-wrap gap-6">
              {[
                { label: '10,000+ students', sub: 'tracked daily' },
                { label: '99.9% uptime', sub: 'guaranteed' },
                { label: 'Live GPS', sub: 'every 3 seconds' },
              ].map(({ label, sub }) => (
                <div key={label}>
                  <div className="text-sm font-bold text-gray-900">{label}</div>
                  <div className="text-xs text-gray-400">{sub}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Animated route graphic */}
          <div className="relative flex items-center justify-center">
            <div className="relative w-full max-w-sm mx-auto">
              {/* Background card */}
              <div className="bg-gray-50 border border-gray-200 rounded-3xl p-8 shadow-sm">
                <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">Live Route Preview</div>
                {/* SVG Route Animation */}
                <svg viewBox="0 0 300 220" className="w-full" fill="none" xmlns="http://www.w3.org/2000/svg">
                  {/* Dashed route path */}
                  <path
                    d="M 30 180 Q 80 120 150 100 Q 220 80 270 40"
                    stroke="#E5E7EB"
                    strokeWidth="3"
                    strokeDasharray="8 6"
                    fill="none"
                  />
                  <path
                    d="M 30 180 Q 80 120 150 100 Q 220 80 270 40"
                    stroke="#F59E0B"
                    strokeWidth="2"
                    strokeDasharray="8 6"
                    fill="none"
                    style={{
                      strokeDashoffset: 0,
                      animation: 'routeDash 1.5s linear infinite',
                    }}
                  />
                  {/* Stop dots */}
                  {[
                    { cx: 30, cy: 180, label: 'Stop A' },
                    { cx: 95, cy: 128, label: 'Stop B' },
                    { cx: 165, cy: 97, label: 'Stop C' },
                    { cx: 270, cy: 40, label: 'School' },
                  ].map(({ cx, cy, label }, i) => (
                    <g key={label}>
                      <circle cx={cx} cy={cy} r="8" fill="white" stroke="#E5E7EB" strokeWidth="2" />
                      <circle cx={cx} cy={cy} r="4" fill={i === 3 ? '#10B981' : '#9CA3AF'} />
                    </g>
                  ))}
                  {/* Animated bus dot */}
                  <circle r="10" fill="#F59E0B" stroke="white" strokeWidth="3">
                    <animateMotion
                      dur="4s"
                      repeatCount="indefinite"
                      path="M 30 180 Q 80 120 150 100 Q 220 80 270 40"
                    />
                  </circle>
                </svg>
                {/* Info strip */}
                <div className="mt-4 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-gray-400">Bus BUS-101</div>
                    <div className="text-sm font-bold text-gray-900">On route · ETA 8 min</div>
                  </div>
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 border border-green-200 rounded-full text-xs font-semibold text-green-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                    Live
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Trust Strip ──────────────────────────────────────────────────── */}
      <section className="border-y border-gray-100 bg-gray-50 py-10 px-4">
        <div className="max-w-5xl mx-auto text-center">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-6">Trusted by schools across India</p>
          <div className="flex flex-wrap justify-center gap-8">
            {[
              { icon: Users, label: '10,000+ Students', desc: 'tracked daily' },
              { icon: Shield, label: '99.9% Uptime', desc: 'guaranteed SLA' },
              { icon: MapPin, label: 'Live GPS', desc: 'every 3 seconds' },
              { icon: Bell, label: 'Instant Alerts', desc: 'boarding & SOS' },
            ].map(({ icon: Icon, label, desc }) => (
              <div key={label} className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white border border-gray-200 flex items-center justify-center">
                  <Icon className="w-4 h-4 text-gray-600" />
                </div>
                <div className="text-left">
                  <div className="text-sm font-bold text-gray-900">{label}</div>
                  <div className="text-xs text-gray-400">{desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How It Works ─────────────────────────────────────────────────── */}
      <section id="how-it-works" className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center mb-14 animate-on-scroll">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">How it works</h2>
          <p className="text-gray-500 mt-3 max-w-xl mx-auto">Three simple steps to complete school bus safety.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              step: '01',
              title: 'Driver starts trip',
              desc: 'The bus driver opens their console, starts the route, and GPS broadcasting begins immediately.',
            },
            {
              step: '02',
              title: 'Live tracking begins',
              desc: 'Parents see the bus location on a live map, with ETA to their child\'s stop updated every 3 seconds.',
            },
            {
              step: '03',
              title: 'Instant boarding alerts',
              desc: 'When your child boards or deboarded, you receive a real-time push notification instantly.',
            },
          ].map(({ step, title, desc }) => (
            <div
              key={step}
              className="animate-on-scroll bg-white border border-gray-200 rounded-2xl p-7 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="text-4xl font-black text-gray-100 mb-4 select-none">{step}</div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">{title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Role Cards ───────────────────────────────────────────────────── */}
      <section id="portals" className="py-24 px-4 sm:px-6 lg:px-8 bg-gray-50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-14 animate-on-scroll">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">Three portals, one system</h2>
            <p className="text-gray-500 mt-3 max-w-xl mx-auto">Tailored experiences for every stakeholder.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                role: 'Parent',
                color: '#10B981',
                bg: 'bg-green-50',
                border: 'border-green-200',
                accent: 'border-l-4 border-l-green-500',
                icon: Users,
                desc: 'Live map to track your child\'s bus, real-time boarding alerts, ETA to your child\'s stop, and historical attendance.',
                features: ['Live bus location', 'Boarding notifications', 'ETA countdown', 'Trip history'],
              },
              {
                role: 'Driver',
                color: '#F59E0B',
                bg: 'bg-amber-50',
                border: 'border-amber-200',
                accent: 'border-l-4 border-l-amber-500',
                icon: Bus,
                desc: 'Touch-first console for starting trips, QR student boarding, GPS broadcasting, and emergency SOS dispatch.',
                features: ['One-tap trip start', 'QR code scanner', 'Student manifest', 'SOS emergency'],
              },
              {
                role: 'Admin',
                color: '#111827',
                bg: 'bg-gray-100',
                border: 'border-gray-200',
                accent: 'border-l-4 border-l-gray-900',
                icon: Shield,
                desc: 'Full fleet command center with live map, analytics, attendance, alerts management, and route configuration.',
                features: ['Fleet overview', 'Live alerts', 'Analytics', 'Route management'],
              },
            ].map(({ role, bg, border, accent, icon: Icon, desc, features, color }) => (
              <div
                key={role}
                className={`animate-on-scroll bg-white rounded-2xl border ${border} shadow-sm hover:shadow-md transition-shadow overflow-hidden ${accent}`}
              >
                <div className={`${bg} px-6 pt-6 pb-4`}>
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center"
                      style={{ backgroundColor: color + '20' }}
                    >
                      <Icon className="w-5 h-5" style={{ color }} />
                    </div>
                    <span className="text-base font-bold text-gray-900">{role} Portal</span>
                  </div>
                  <p className="text-sm text-gray-600 leading-relaxed">{desc}</p>
                </div>
                <div className="px-6 py-4 space-y-2">
                  {features.map((f) => (
                    <div key={f} className="flex items-center gap-2 text-sm text-gray-700">
                      <CheckCircle2 className="w-4 h-4 text-gray-400 shrink-0" />
                      {f}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Safety Promise ───────────────────────────────────────────────── */}
      <section id="safety" className="py-24 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-4xl mx-auto text-center animate-on-scroll">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 mb-6">
            <Shield className="w-7 h-7 text-amber-600" />
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight mb-4">
            Our Safety Promise
          </h2>
          <p className="text-lg text-gray-500 leading-relaxed mb-8 max-w-2xl mx-auto">
            Every child deserves to arrive safely. SafeRide uses military-grade GPS precision, real-time SOS alerts,
            missed-child detection, and automatic parent notifications to ensure no child is ever left behind.
          </p>
          <div className="grid sm:grid-cols-3 gap-6 text-left">
            {[
              { title: 'Missed Child Detection', desc: 'Automatic alerts when boarded students are not marked deboarded at trip end.' },
              { title: 'Emergency SOS', desc: 'One-tap SOS from driver console dispatches alerts to admin and all parents instantly.' },
              { title: 'GPS Freshness Monitor', desc: 'Parents see exactly how fresh the GPS signal is — updated every 3 seconds.' },
            ].map(({ title, desc }) => (
              <div key={title} className="bg-gray-50 border border-gray-200 rounded-2xl p-5">
                <div className="w-2 h-2 rounded-full bg-amber-500 mb-3" />
                <h3 className="text-sm font-bold text-gray-900 mb-1">{title}</h3>
                <p className="text-xs text-gray-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA Footer ───────────────────────────────────────────────────── */}
      <section className="py-24 px-4 bg-gray-900 text-white text-center animate-on-scroll">
        <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-4">
          Ready to give parents peace of mind?
        </h2>
        <p className="text-gray-400 mb-8 max-w-md mx-auto">
          Join schools already using SafeRide to track buses and keep children safe.
        </p>
        <button
          onClick={() => navigate('/login')}
          className="h-12 px-8 bg-amber-500 text-gray-900 font-bold rounded-xl hover:bg-amber-400 transition-all hover:shadow-lg flex items-center gap-2 mx-auto"
        >
          Sign In to SafeRide
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>

      {/* ── Footer ───────────────────────────────────────────────────────── */}
      <footer className="bg-gray-900 border-t border-white/10 px-4 py-8 text-center">
        <div className="flex items-center justify-center gap-2 mb-3">
          <div className="w-7 h-7 rounded-lg bg-amber-500 flex items-center justify-center">
            <Bus className="w-4 h-4 text-white" strokeWidth={2.2} />
          </div>
          <span className="text-sm font-bold text-white">SafeRide</span>
        </div>
        <p className="text-xs text-gray-500">
          © {new Date().getFullYear()} SafeRide · School Bus Tracking &amp; Safety System
        </p>
      </footer>
    </div>
  )
}

export default Landing
