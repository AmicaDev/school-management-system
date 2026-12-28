import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, errorMessage, items } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useApp } from '../contexts/AppContext'
import { Alert, ConfirmModal, Empty, SaveButton, Skeleton } from '../components/ui'

const THEME_OPTIONS = [
  { id: 'system', label: 'System Default', icon: '💻', desc: 'Follow your device appearance' },
  { id: 'light', label: 'Light', icon: '☀', desc: 'Bright, high-contrast surfaces' },
  { id: 'dark', label: 'Dark', icon: '🌙', desc: 'Low-glare dark interface' },
]

export function ProfileSettingsPage({ embedded = false, onClose }) {
  const { user, setUser, logout } = useAuth()
  const { themeMode, setThemeMode, showToast } = useApp()
  const navigate = useNavigate()

  const isAdmin = user?.role === 'ADMIN'
  const isParent = user?.role === 'PARENT'

  // Profile fields: Username, First Name, Last Name, Email
  const [profile, setProfile] = useState({
    username: user?.username || '',
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    email: user?.email || '',
  })
  const [profileSaveState, setProfileSaveState] = useState('idle') // idle | saving | saved | error
  const [profileMsg, setProfileMsg] = useState({ kind: 'info', text: '' })

  useEffect(() => {
    setProfile({
      username: user?.username || '',
      first_name: user?.first_name || '',
      last_name: user?.last_name || '',
      email: user?.email || '',
    })
  }, [user?.username, user?.first_name, user?.last_name, user?.email])

  const saveProfile = async (e) => {
    e.preventDefault()
    setProfileSaveState('saving')
    setProfileMsg({ kind: 'info', text: '' })
    try {
      const { data } = await api.patch('/auth/me/', {
        username: profile.username.trim(),
        first_name: profile.first_name.trim(),
        last_name: profile.last_name.trim(),
        email: profile.email.trim(),
      })
      setUser(data)
      setProfileSaveState('saved')
      setProfileMsg({ kind: 'success', text: 'Profile changes saved successfully.' })
      showToast('Profile settings saved.', 'success')
      setTimeout(() => setProfileSaveState((s) => (s === 'saved' ? 'idle' : s)), 2600)
    } catch (err) {
      const msg = errorMessage(err) || 'Failed to save profile changes.'
      setProfileSaveState('error')
      setProfileMsg({ kind: 'error', text: msg })
      showToast(`Not saved: ${msg}`, 'error')
    }
  }

  // Change Password (visible/enabled for Admin only)
  const [pwForm, setPwForm] = useState({ old_password: '', new_password: '', confirm: '' })
  const [showOldPw, setShowOldPw] = useState(false)
  const [showNewPw, setShowNewPw] = useState(false)
  const [pwSaveState, setPwSaveState] = useState('idle')
  const [pwMsg, setPwMsg] = useState({ kind: 'info', text: '' })

  const submitChangePw = async (e) => {
    e.preventDefault()
    if (!isAdmin) return
    setPwMsg({ kind: 'info', text: '' })
    if (pwForm.new_password !== pwForm.confirm) {
      setPwSaveState('error')
      setPwMsg({ kind: 'error', text: 'New passwords do not match.' })
      showToast('Not saved: New passwords do not match.', 'error')
      return
    }
    if (pwForm.new_password.length < 8) {
      setPwSaveState('error')
      setPwMsg({ kind: 'error', text: 'New password must be at least 8 characters long.' })
      showToast('Not saved: Password must be at least 8 characters.', 'error')
      return
    }
    setPwSaveState('saving')
    try {
      await api.post('/auth/change-password/', {
        old_password: pwForm.old_password,
        new_password: pwForm.new_password,
      })
      setPwForm({ old_password: '', new_password: '', confirm: '' })
      setPwSaveState('saved')
      setPwMsg({ kind: 'success', text: 'Password updated successfully.' })
      showToast('Password updated successfully.', 'success')
      setTimeout(() => setPwSaveState((s) => (s === 'saved' ? 'idle' : s)), 2600)
    } catch (err) {
      const msg =
        err.response?.data?.old_password?.[0] ||
        err.response?.data?.new_password?.[0] ||
        errorMessage(err) ||
        'Failed to update password.'
      setPwSaveState('error')
      setPwMsg({ kind: 'error', text: msg })
      showToast(`Not saved: ${msg}`, 'error')
    }
  }

  // Logout confirmation dialog
  const [confirmLogout, setConfirmLogout] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  const handleConfirmLogout = async () => {
    setLoggingOut(true)
    try {
      await logout()
      if (onClose) onClose()
      navigate('/login')
    } finally {
      setLoggingOut(false)
      setConfirmLogout(false)
    }
  }

  // Parent self-delete account
  const [confirmDeleteSelf, setConfirmDeleteSelf] = useState(false)
  const [deletingSelf, setDeletingSelf] = useState(false)

  const handleDeleteSelf = async () => {
    if (!isParent) return
    setDeletingSelf(true)
    try {
      await api.delete('/auth/me/')
      showToast('Your parent account has been deleted.', 'info')
      if (onClose) onClose()
      await logout()
      navigate('/login', { replace: true })
    } catch (err) {
      showToast(errorMessage(err) || 'Failed to delete account.', 'error')
      setDeletingSelf(false)
      setConfirmDeleteSelf(false)
    }
  }

  // Admin: Account Management / Other Users (Delete Account restricted to Parent accounts only)
  const [parentAccounts, setParentAccounts] = useState([])
  const [loadingParents, setLoadingParents] = useState(false)
  const [deleteTargetParent, setDeleteTargetParent] = useState(null)
  const [deletingParent, setDeletingParent] = useState(false)

  useEffect(() => {
    if (!isAdmin) return
    setLoadingParents(true)
    api.get('/auth/users/', { params: { role: 'PARENT', page_size: 100 } })
      .then((res) => setParentAccounts(items(res.data)))
      .catch(() => setParentAccounts([]))
      .finally(() => setLoadingParents(false))
  }, [isAdmin])

  const handleAdminDeleteParent = async () => {
    if (!deleteTargetParent || deleteTargetParent.role !== 'PARENT') return
    setDeletingParent(true)
    try {
      await api.delete(`/auth/users/${deleteTargetParent.id}/permanent-delete/`)
      setParentAccounts((prev) => prev.filter((p) => p.id !== deleteTargetParent.id))
      showToast(`Parent account "${deleteTargetParent.username}" deleted.`, 'success')
      setDeleteTargetParent(null)
    } catch (err) {
      showToast(errorMessage(err) || 'Failed to delete parent account.', 'error')
    } finally {
      setDeletingParent(false)
    }
  }

  return (
    <div
      className={`stack${embedded ? ' profile-settings-embedded' : ''}`}
      style={embedded ? { width: '100%' } : { maxWidth: 820, margin: '0 auto' }}
    >
      {/* Profile Details */}
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Profile Settings</h2>
            <p className="muted" style={{ margin: 0 }}>Update your account identity and contact details.</p>
          </div>
          <span className="badge info">{user?.role}</span>
        </div>
        <Alert kind={profileMsg.kind}>{profileMsg.text}</Alert>
        <form onSubmit={saveProfile} className="stack">
          <div className="grid cols-2">
            <div className="field">
              <label htmlFor="ps-username">Username</label>
              <input
                id="ps-username"
                className="input"
                value={profile.username}
                onChange={(e) => { setProfile({ ...profile, username: e.target.value }); setProfileSaveState('idle') }}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="ps-email">Email</label>
              <input
                id="ps-email"
                type="email"
                className="input"
                value={profile.email}
                onChange={(e) => { setProfile({ ...profile, email: e.target.value }); setProfileSaveState('idle') }}
              />
            </div>
            <div className="field">
              <label htmlFor="ps-first-name">First Name</label>
              <input
                id="ps-first-name"
                className="input"
                value={profile.first_name}
                onChange={(e) => { setProfile({ ...profile, first_name: e.target.value }); setProfileSaveState('idle') }}
              />
            </div>
            <div className="field">
              <label htmlFor="ps-last-name">Last Name</label>
              <input
                id="ps-last-name"
                className="input"
                value={profile.last_name}
                onChange={(e) => { setProfile({ ...profile, last_name: e.target.value }); setProfileSaveState('idle') }}
              />
            </div>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <SaveButton state={profileSaveState} idleLabel="Save Changes" />
          </div>
        </form>
      </section>

      {/* Change Password — visible/enabled for Admin only */}
      {isAdmin && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Change Password</h2>
              <p className="muted" style={{ margin: 0 }}>Admin only. Choose a strong password of at least 8 characters.</p>
            </div>
          </div>
          <Alert kind={pwMsg.kind}>{pwMsg.text}</Alert>
          <form onSubmit={submitChangePw} className="stack">
            <div className="field">
              <label htmlFor="ps-old-pw">Current password *</label>
              <div className="pw-wrap">
                <input
                  id="ps-old-pw"
                  type={showOldPw ? 'text' : 'password'}
                  className="input"
                  required
                  value={pwForm.old_password}
                  onChange={(e) => { setPwForm({ ...pwForm, old_password: e.target.value }); setPwSaveState('idle') }}
                  placeholder="Enter current password"
                />
                <button type="button" className="pw-eye" onClick={() => setShowOldPw((s) => !s)} aria-label="Toggle password">
                  {showOldPw ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
            <div className="grid cols-2">
              <div className="field">
                <label htmlFor="ps-new-pw">New password *</label>
                <div className="pw-wrap">
                  <input
                    id="ps-new-pw"
                    type={showNewPw ? 'text' : 'password'}
                    className="input"
                    required
                    minLength={8}
                    value={pwForm.new_password}
                    onChange={(e) => { setPwForm({ ...pwForm, new_password: e.target.value }); setPwSaveState('idle') }}
                    placeholder="At least 8 characters"
                  />
                  <button type="button" className="pw-eye" onClick={() => setShowNewPw((s) => !s)} aria-label="Toggle password">
                    {showNewPw ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
              <div className="field">
                <label htmlFor="ps-confirm-pw">Confirm new password *</label>
                <input
                  id="ps-confirm-pw"
                  type={showNewPw ? 'text' : 'password'}
                  className="input"
                  required
                  value={pwForm.confirm}
                  onChange={(e) => { setPwForm({ ...pwForm, confirm: e.target.value }); setPwSaveState('idle') }}
                  placeholder="Repeat new password"
                />
              </div>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <SaveButton state={pwSaveState} idleLabel="Save Changes" />
            </div>
          </form>
        </section>
      )}

      {/* Theme Appearance */}
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Theme Appearance</h2>
            <p className="muted" style={{ margin: 0 }}>Choose how the application looks on this device.</p>
          </div>
        </div>
        <div className="theme-choice-grid" role="radiogroup" aria-label="Theme appearance">
          {THEME_OPTIONS.map((opt) => {
            const active = themeMode === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`theme-choice-card${active ? ' active' : ''}`}
                onClick={() => {
                  setThemeMode(opt.id)
                  showToast(`Theme set to ${opt.label}.`, 'info', 2200)
                }}
              >
                <span className="theme-choice-icon" aria-hidden="true">{opt.icon}</span>
                <b>{opt.label}</b>
                <span className="muted" style={{ fontSize: 12 }}>{opt.desc}</span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Account Management / Other Users — Delete Account restricted to Parent accounts only */}
      {isAdmin && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Account Management — Parent Accounts</h2>
              <p className="muted" style={{ margin: 0 }}>
                Delete Account is strictly restricted to Parent accounts only.
              </p>
            </div>
          </div>
          {loadingParents ? (
            <Skeleton rows={3} />
          ) : !parentAccounts.length ? (
            <Empty title="No parent accounts found" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Username</th>
                    <th>Email</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {parentAccounts.map((p) => (
                    <tr key={p.id}>
                      <td><b>{p.full_name || '—'}</b></td>
                      <td><code>@{p.username}</code></td>
                      <td>{p.email || '—'}</td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn sm danger"
                          onClick={() => setDeleteTargetParent(p)}
                        >
                          Delete Account
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Delete Account (Parent only) */}
      {isParent && (
        <section className="panel" style={{ borderLeft: '4px solid var(--danger)' }}>
          <div className="panel-head">
            <div>
              <h2 style={{ color: 'var(--danger)' }}>Delete Account</h2>
              <p className="muted" style={{ margin: 0 }}>
                Permanently delete your parent account. This action cannot be undone.
              </p>
            </div>
            <button
              type="button"
              className="btn danger"
              onClick={() => setConfirmDeleteSelf(true)}
            >
              Delete Account
            </button>
          </div>
        </section>
      )}

      {/* Log Out */}
      <section className="panel">
        <div className="row spread">
          <div>
            <h3 style={{ margin: 0 }}>Sign Out</h3>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: 13 }}>
              End your current session on this device.
            </p>
          </div>
          <button type="button" className="btn danger" onClick={() => setConfirmLogout(true)}>
            Log Out
          </button>
        </div>
      </section>

      {confirmLogout && (
        <ConfirmModal
          title="Confirm Log Out"
          message="Are you sure you want to log out of your account?"
          confirmLabel="Log Out"
          danger
          busy={loggingOut}
          onConfirm={handleConfirmLogout}
          onClose={() => setConfirmLogout(false)}
        />
      )}

      {confirmDeleteSelf && (
        <ConfirmModal
          title="Delete Parent Account"
          message="Are you sure you want to permanently delete your parent account? This cannot be undone and you will be signed out immediately."
          confirmLabel="Delete Account"
          danger
          busy={deletingSelf}
          onConfirm={handleDeleteSelf}
          onClose={() => setConfirmDeleteSelf(false)}
        />
      )}

      {deleteTargetParent && (
        <ConfirmModal
          title="Delete Parent Account"
          message={`Permanently delete parent account "${deleteTargetParent.full_name || deleteTargetParent.username}" (@${deleteTargetParent.username})? This action cannot be undone.`}
          confirmLabel="Delete Account"
          danger
          busy={deletingParent}
          onConfirm={handleAdminDeleteParent}
          onClose={() => setDeleteTargetParent(null)}
        />
      )}
    </div>
  )
}
