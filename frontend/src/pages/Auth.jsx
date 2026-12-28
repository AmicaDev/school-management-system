import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { api, errorMessage, fieldErrors } from '../services/api'
import { HOME, useAuth } from '../contexts/AuthContext'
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

export function Login() {
  const { login, teacherLogin } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const [sp] = useSearchParams()
  const [mode, setMode] = useState(() => (sp.get('role') === 'bursar' || sp.get('portal') === 'bursar' ? 'bursar' : 'general'))
  const [f, setF] = useState({ username: '', password: '' })
  const [showPw, setShowPw] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const isTeacher = mode === 'teacher'
  const isBursar = mode === 'bursar'

  const switchMode = (newMode) => {
    setMode(newMode)
    setErr('')
    setF({ username: '', password: '' })
    setShowPw(false)
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!f.username || !f.password) {
      return setErr(
        isTeacher
          ? 'Enter your teacher identifier and admin-issued code.'
          : isBursar
          ? 'Enter your bursar username (or email) and password.'
          : 'Enter your username (or student index number) and password.'
      )
    }
    setBusy(true); setErr('')
    try {
      const u = isTeacher
        ? await teacherLogin(f.username.trim(), f.password.trim())
        : await login(f.username.trim(), f.password)

      if (isBursar) {
        if (u.role === 'BURSAR') {
          nav('/bursar', { replace: true })
          return
        }
      }

      const from = loc.state?.from
      nav(from && from.startsWith(HOME[u.role]) ? from : HOME[u.role], { replace: true })
    } catch (e2) {
      setErr(e2.response?.status === 401 ? 'Incorrect username or password.' : errorMessage(e2))
      setBusy(false)
    }
  }

  const subtitle = isBursar
    ? 'Sign in using your assigned Bursar or Accountant credentials to access Finance Management.'
    : isTeacher
    ? 'Sign in using your assigned teacher username, email, or full name and your admin-issued code.'
    : "Parents can sign in with their child's index number."

  return (
    <AuthLayout
      title={isBursar ? 'Bursar & Accountant sign in' : isTeacher ? 'Teacher sign in' : 'Sign in'}
      subtitle={subtitle}
    >
      <Alert>{err}</Alert>
      <form onSubmit={submit} className="auth-form" noValidate>
        <div className="field">
          <label htmlFor="u">
            {isBursar ? 'Bursar username or email' : isTeacher ? 'Teacher username' : 'Username or student index number'}
          </label>
          <input
            id="u"
            className="input auth-input"
            autoComplete="username"
            placeholder={isBursar ? 'bursar_username or email' : isTeacher ? 'Username, email, or full name' : 'Username'}
            value={f.username}
            onChange={(e) => setF({ ...f, username: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="p">{isTeacher ? 'Subject code (given by the administrator)' : 'Password'}</label>
          <div className="pw-wrap">
            <input
              id="p"
              type={showPw ? 'text' : 'password'}
              className="input auth-input"
              autoComplete={isTeacher ? 'one-time-code' : 'current-password'}
              placeholder={isTeacher ? 'Admin-issued code' : 'Password'}
              value={f.password}
              onChange={(e) => setF({ ...f, password: e.target.value })}
            />
            <EyeToggle show={showPw} onToggle={() => setShowPw((s) => !s)} />
          </div>
        </div>
        <button className="btn primary auth-btn" disabled={busy}>
          {busy ? 'Signing in…' : isBursar ? 'Sign in to Finance Management' : 'Sign in'}
        </button>
      </form>
      <div className="auth-secondary">
        {!isBursar ? (
          <button
            type="button"
            className="btn ghost auth-switch-btn"
            onClick={() => switchMode('bursar')}
          >
            Sign in as Bursar or Accountant
          </button>
        ) : (
          <button
            type="button"
            className="btn ghost auth-switch-btn"
            onClick={() => switchMode('general')}
          >
            ← Back to standard sign in
          </button>
        )}
        <p className="auth-links">
          {isTeacher ? (
            <button type="button" onClick={() => switchMode('general')}>
              Sign in as a student or staff
            </button>
          ) : (
            <button type="button" onClick={() => switchMode('teacher')}>
              Sign in as a teacher?
            </button>
          )}
          <span className="auth-dot-sep" aria-hidden="true">·</span>
          <Link to="/forgot-password">Forgot password</Link>
          {!isBursar && (
            <>
              <span className="auth-dot-sep" aria-hidden="true">·</span>
              <Link to="/register">Need an account?</Link>
            </>
          )}
        </p>
      </div>
    </AuthLayout>
  )
}

export function Register() {
  return (
    <AuthLayout
      title="Request an account"
      subtitle="Accounts are created by your school administrator so that every user is verified."
    >
      <div className="auth-info-box">
        <p><b>Parents:</b> ask the school office for your child's index number and a temporary password.</p>
        <p><b>Teachers:</b> sign in using your assigned teacher username (or email/full name) and the code given by your administrator.</p>
      </div>
      <Link to="/login" className="btn primary auth-btn">Back to sign in</Link>
    </AuthLayout>
  )
}

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [done, setDone] = useState(false)
  const [err, setErr] = useState('')
  const submit = async (e) => {
    e.preventDefault(); setErr('')
    try { await api.post('/auth/password-reset/', { email }); setDone(true) } catch (x) { setErr(errorMessage(x)) }
  }
  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your registered email address and we will send you a password reset link."
    >
      {done ? (
        <Alert kind="success">If that address is registered, a reset link is on its way.</Alert>
      ) : (
        <form onSubmit={submit} className="auth-form">
          <Alert>{err}</Alert>
          <div className="field">
            <label htmlFor="e">Email address</label>
            <input
              id="e"
              type="email"
              required
              className="input auth-input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <button className="btn primary auth-btn">Send reset link</button>
        </form>
      )}
      <p className="auth-links">
        <Link to="/login">← Back to sign in</Link>
      </p>
    </AuthLayout>
  )
}

export function ResetPassword() {
  const [sp] = useSearchParams()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [msg, setMsg] = useState({ kind: 'error', text: '' })
  const submit = async (e) => {
    e.preventDefault()
    if (pw !== pw2) return setMsg({ kind: 'error', text: 'Passwords do not match.' })
    try {
      await api.post('/auth/password-reset/confirm/', { uid: sp.get('uid'), token: sp.get('token'), new_password: pw })
      setMsg({ kind: 'success', text: 'Password updated. You can now sign in.' })
    } catch (x) { setMsg({ kind: 'error', text: Object.values(fieldErrors(x))[0] || errorMessage(x) }) }
  }
  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Create a strong new password with at least 8 characters."
    >
      <Alert kind={msg.kind}>{msg.text}</Alert>
      <form onSubmit={submit} className="auth-form">
        <div className="field">
          <label htmlFor="n1">New password</label>
          <input id="n1" type="password" className="input auth-input" minLength={8} required value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" placeholder="New password" />
        </div>
        <div className="field">
          <label htmlFor="n2">Confirm password</label>
          <input id="n2" type="password" className="input auth-input" required value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" placeholder="Confirm password" />
        </div>
        <button className="btn primary auth-btn">Update password</button>
      </form>
      <p className="auth-links">
        <Link to="/login">← Back to sign in</Link>
      </p>
    </AuthLayout>
  )
}

export function Logout() {
  const { logout } = useAuth()
  const nav = useNavigate()
  useState(() => { logout().finally(() => nav('/login', { replace: true })) })
  return <div className="state"><span className="spinner" /> Signing out…</div>
}
