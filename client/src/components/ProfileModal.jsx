import React, { useState } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import { X, User, Phone, Mail, Lock, Shield, Check, Loader2, Sparkles, Palette } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'

const ProfileModal = ({ isOpen, onClose }) => {
  const { user, updateUser } = useAuth()
  const { accent, setAccent, presets } = useTheme()

  const [name, setName] = useState(user?.name || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [saving, setSaving] = useState(false)

  if (!isOpen) return null

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    if (saving) return

    if (!name.trim()) {
      toast.error('Name cannot be empty')
      return
    }

    if (newPassword) {
      if (!currentPassword) {
        toast.error('Current password is required to change password')
        return
      }
      if (newPassword.length < 6) {
        toast.error('New password must be at least 6 characters')
        return
      }
      if (newPassword !== confirmPassword) {
        toast.error('New passwords do not match')
        return
      }
    }

    try {
      setSaving(true)
      const payload = {
        name: name.trim(),
        phone: phone.trim() || null,
      }
      if (newPassword) {
        payload.currentPassword = currentPassword
        payload.newPassword = newPassword
      }

      const res = await axios.put('/api/auth/profile', payload)
      if (res.data.success) {
        toast.success('Account profile updated successfully')
        updateUser({ name: res.data.user.name, phone: res.data.user.phone })
        setCurrentPassword('')
        setNewPassword('')
        setConfirmPassword('')
        onClose()
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white border border-white/[0.12] rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-7 py-5 border-b border-gray-200 bg-gray-50/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/15 text-teal-400 border border-teal-500/30 flex items-center justify-center shadow-glow-primary">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-gray-900 tracking-tight">
                Account Settings & Appearance
              </h2>
              <p className="text-xs text-gray-500">Manage credentials & switch god-tier colorways</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-gray-500 hover:text-gray-900 p-2 rounded-lg hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSaveProfile} className="p-7 space-y-5 overflow-y-auto flex-1">
          {/* ── God-Tier Accent Selector ─────────────────────────────────────── */}
          <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-teal-400" />
                <span className="text-xs font-bold text-white uppercase tracking-wider">
                  God-Tier Accent Colorway
                </span>
              </div>
              <span className="text-[11px] font-mono text-teal-400">Live preview</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {presets.map((preset) => {
                const isSelected = accent === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setAccent(preset.id)}
                    className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'bg-white/[0.08] border-white/[0.25] shadow-subtle ring-1 ring-white/20'
                        : 'bg-gray-50/60 hover:bg-white/[0.05] border-gray-100'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full shrink-0 mt-0.5"
                      style={{
                        backgroundColor: preset.colorHex,
                        boxShadow: isSelected ? `0 0 12px ${preset.colorHex}` : 'none',
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-white truncate">
                          {preset.name}
                        </span>
                        {isSelected && (
                          <Check className="w-3 h-3 text-teal-400 shrink-0" />
                        )}
                      </div>
                      <span className="text-[10px] text-gray-500 line-clamp-1 block">
                        {preset.tagline}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label htmlFor="profile-email" className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wider">
              Registered Email (Read-only)
            </label>
            <div className="flex items-center gap-2.5 h-11 px-3.5 rounded-xl bg-gray-50 border border-gray-200 text-gray-500 text-sm">
              <Mail className="w-4 h-4 text-gray-400" />
              <span>{user?.email}</span>
              <span className="ml-auto font-mono text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-teal-500/10 text-teal-300 border border-teal-500/20">
                {user?.role}
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="profile-name" className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wider">
              Full Name
            </label>
            <div className="relative">
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-gray-50 border border-gray-200 text-white text-sm focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition-all"
              />
              <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
            </div>
          </div>

          <div>
            <label htmlFor="profile-phone" className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wider">
              Contact Phone
            </label>
            <div className="relative">
              <input
                id="profile-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98450 00000"
                className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-gray-50 border border-gray-200 text-white text-sm focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition-all font-mono"
              />
              <Phone className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
            </div>
          </div>

          <div className="pt-4 border-t border-gray-200">
            <p className="text-xs font-semibold text-gray-600 mb-2.5 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-teal-400" />
              <span>Change Password <span className="text-gray-400 font-normal">(optional)</span></span>
            </p>

            <div className="space-y-2.5">
              <div>
                <input
                  type="password"
                  placeholder="Current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl bg-gray-50 border border-gray-200 text-white text-xs focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition-all placeholder-slate-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="password"
                  placeholder="New password (min 6)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl bg-gray-50 border border-gray-200 text-white text-xs focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition-all placeholder-slate-500"
                />
                <input
                  type="password"
                  placeholder="Confirm password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl bg-gray-50 border border-gray-200 text-white text-xs focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition-all placeholder-slate-500"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium text-gray-500 hover:text-gray-900 hover:bg-white/[0.06] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-teal-600 hover:bg-teal-500 text-white shadow-subtle hover:shadow-sm transition-all disabled:opacity-50 min-h-[42px] btn-primary-gradient"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default ProfileModal
