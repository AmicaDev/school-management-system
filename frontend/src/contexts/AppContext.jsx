import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../services/api'
import { flush, onQueueChange, queued } from '../offline/queue'
import { useAuth } from './AuthContext'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

const getSystemTheme = () => {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** Emit a global in-app toast notification from anywhere (even outside React components). */
export function emitToast(message, kind = 'info', duration = 3800) {
  if (typeof window === 'undefined' || !message) return
  window.dispatchEvent(new CustomEvent('sms:toast', { detail: { message: String(message), kind, duration } }))
}

/** Theme (system | light | dark), school profile, connectivity, sync status, and in-app toast notifications. */
export function AppProvider({ children }) {
  const { user } = useAuth()
  const [themeMode, setThemeModeState] = useState(() => {
    const saved = localStorage.getItem('sms.themeMode')
    if (saved === 'system' || saved === 'light' || saved === 'dark') return saved
    const legacy = localStorage.getItem('sms.theme')
    if (legacy === 'light' || legacy === 'dark') return legacy
    return 'system'
  })
  const [systemTheme, setSystemTheme] = useState(getSystemTheme)
  const theme = themeMode === 'system' ? systemTheme : themeMode

  const [school, setSchool] = useState(null)
  const [online, setOnline] = useState(navigator.onLine)
  const [syncState, setSyncState] = useState('') // '' | OFFLINE | SYNCING | COMPLETE | ERROR
  const [pending, setPending] = useState(0)
  const [toasts, setToasts] = useState([])
  const timer = useRef()
  const toastIdRef = useRef(0)

  const setThemeMode = useCallback((mode) => {
    const next = mode === 'light' || mode === 'dark' || mode === 'system' ? mode : 'system'
    setThemeModeState(next)
    localStorage.setItem('sms.themeMode', next)
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mql = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e) => setSystemTheme(e.matches ? 'dark' : 'light')
    setSystemTheme(mql.matches ? 'dark' : 'light')
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('sms.theme', theme)
  }, [theme])

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const showToast = useCallback((message, kind = 'info', duration = 3800) => {
    if (!message) return
    const id = ++toastIdRef.current
    setToasts((prev) => [...prev.slice(-3), { id, message: String(message), kind }])
    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id))
      }, duration)
    }
  }, [])

  useEffect(() => {
    const onToast = (e) => {
      const { message, kind = 'info', duration = 3800 } = e.detail || {}
      showToast(message, kind, duration)
    }
    window.addEventListener('sms:toast', onToast)
    return () => window.removeEventListener('sms:toast', onToast)
  }, [showToast])

  useEffect(() => {
    if (user && user.role !== 'DEVELOPER') api.get('/academics/school-profile/').then((r) => setSchool(r.data)).catch(() => {})
  }, [user])

  const refreshCount = useCallback(() => queued().then((q) => setPending(q.filter((x) => x.state === 'pending').length)).catch(() => {}), [])

  const sync = useCallback(async () => {
    if (!navigator.onLine || !localStorage.getItem('sms.tokens')) return
    const q = await queued().catch(() => [])
    if (!q.some((x) => x.state === 'pending')) return
    setSyncState('SYNCING')
    const r = await flush()
    clearTimeout(timer.current)
    if (r.failed) setSyncState('ERROR')
    else if (r.stopped) setSyncState(navigator.onLine ? '' : 'OFFLINE')
    else { setSyncState('COMPLETE'); timer.current = setTimeout(() => setSyncState(navigator.onLine ? '' : 'OFFLINE'), 3500) }
    refreshCount()
  }, [refreshCount])

  useEffect(() => {
    const up = () => { setOnline(true); setSyncState(''); sync() }
    const down = () => { setOnline(false); setSyncState('OFFLINE') }
    window.addEventListener('online', up); window.addEventListener('offline', down)
    if (!navigator.onLine) setSyncState('OFFLINE')
    const off = onQueueChange(() => refreshCount())
    refreshCount(); sync()
    const iv = setInterval(sync, 30000)
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); off(); clearInterval(iv) }
  }, [sync, refreshCount])

  const toggleTheme = useCallback(() => {
    setThemeMode(theme === 'light' ? 'dark' : 'light')
  }, [theme, setThemeMode])

  const value = useMemo(() => ({
    theme,
    themeMode,
    setThemeMode,
    toggleTheme,
    school,
    setSchool,
    online,
    syncState,
    pending,
    sync,
    refreshCount,
    showToast,
    dismissToast,
  }), [theme, themeMode, setThemeMode, toggleTheme, school, online, syncState, pending, sync, refreshCount, showToast, dismissToast])

  return (
    <Ctx.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div className="toast-stack" role="region" aria-label="Notifications" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`inapp-toast ${t.kind}`} role={t.kind === 'error' ? 'alert' : 'status'}>
              <span className="inapp-toast-icon" aria-hidden="true">
                {t.kind === 'success' ? '✓' : t.kind === 'error' ? '!' : t.kind === 'warning' ? '⚠' : 'i'}
              </span>
              <span className="inapp-toast-msg">{t.message}</span>
              <button type="button" className="inapp-toast-close" onClick={() => dismissToast(t.id)} aria-label="Dismiss notification">×</button>
            </div>
          ))}
        </div>
      )}
      {syncState && <div className={`sync-bar ${syncState}`} role="status">{{ OFFLINE: 'OFFLINE', SYNCING: 'SYNCING...', COMPLETE: 'SYNC COMPLETE', ERROR: 'SYNC ERROR' }[syncState]}{pending ? ` (${pending} pending)` : ''}</div>}
    </Ctx.Provider>
  )
}
