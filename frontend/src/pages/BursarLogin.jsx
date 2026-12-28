import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { errorMessage } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { Alert } from '../components/ui'
import AuthLayout from '../components/AuthLayout'

function EyeToggle({ show, onToggle }) {
  return (
    <button type="button" className="pw-eye" onClick={onToggle} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>
      {show ? (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
      ) : (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
      )}
    </button>
  )
}

export default function BursarLogin() {
  const { login, logout } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState({ username: '', password: '' })
  const [showPw, setShowPw] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      const user = await login(f.username, f.password)
      if (user.role === 'BURSAR') {
        nav('/bursar', { replace: true })
      } else {
        await logout()
        setErr('Access restricted: This portal is reserved strictly for Bursars.')
      }
    } catch (e) {
      setErr(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Bursar Portal Login"
      subtitle="Enter your bursar credentials to access fee collections, accounts, and official receipts."
    >
      {err && <Alert kind="error">{err}</Alert>}

      <form onSubmit={handleSubmit} className="auth-form">
        <div className="field">
          <label htmlFor="bursar-username">Username or Email *</label>
          <input
            id="bursar-username"
            className="input auth-input"
            autoComplete="username"
            required
            autoFocus
            value={f.username}
            onChange={(e) => setF({ ...f, username: e.target.value })}
            placeholder="bursar_username"
          />
        </div>

        <div className="field">
          <label htmlFor="bursar-password">Password *</label>
          <div className="pw-wrap">
            <input
              id="bursar-password"
              className="input auth-input"
              type={showPw ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={f.password}
              onChange={(e) => setF({ ...f, password: e.target.value })}
              placeholder="••••••••"
            />
            <EyeToggle show={showPw} onToggle={() => setShowPw((s) => !s)} />
          </div>
        </div>

        <button className="btn primary auth-btn" type="submit" disabled={busy}>
          {busy ? 'Authenticating…' : 'Sign In to Finance Portal'}
        </button>
      </form>

      <p className="auth-links">
        <Link to="/login">← Main School Login</Link>
        <span className="auth-dot-sep" aria-hidden="true">·</span>
        <Link to="/forgot-password">Forgot password?</Link>
      </p>
    </AuthLayout>
  )
}
