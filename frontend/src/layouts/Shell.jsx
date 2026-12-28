import { Suspense, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useApp } from '../contexts/AppContext'
import { api, mediaUrl } from '../services/api'
import { Modal, Skeleton } from '../components/ui'
import { ProfileSettingsPage } from '../features/ProfileSettings'

export const NAVS = {
  ADMIN: [
    ['Overview', '/admin', '▦', true], ['sec', 'People'],
    ['Students', '/admin/students', '🎓'], ['Parents', '/admin/parents', '👪'], ['Teachers', '/admin/teachers', '👩‍🏫'], ['Bursars & Cashiers', '/admin/bursars', '💼'], ['Staff', '/admin/staff', '🧑‍💼'], ['Recycle bin', '/admin/recycle-bin', '♻'],
    ['sec', 'Academics'], ['Classes & streams', '/admin/classes', '🏫'], ['Subjects', '/admin/subjects', '📘'], ['Teacher assignments', '/admin/assignments', '📋'], ['Years & terms', '/admin/academics', '📅'],
    ['Grading', '/admin/grading', '🅰'], ['Timetable', '/admin/timetable', '🕒'], ['Events', '/admin/events', '📣'],
    ['sec', 'Operations'], ['Attendance', '/admin/attendance', '✔'], ['Results', '/admin/results', '📝'], ['Reports', '/admin/reports', '🖨'],
    ['Analytics', '/admin/analytics', '📈'], ['Enquiries', '/admin/enquiries', '✉'], ['Notifications', '/admin/notifications', '🔔'],
    ['sec', 'Finance & Fees'],
    ['Finance overview', '/admin/finance', '💰'],
    ['sec', 'System'], ['School profile', '/admin/settings', '⚙'], ['Users', '/admin/users', '🔑'], ['Audit logs', '/admin/audit', '🛡'],
  ],
  BURSAR: [
    ['Dashboard', '/bursar', '▦', true],
    ['sec', 'Cashier & Fees'],
    ['Record payment', '/bursar/payments/new', '💳'],
    ['Student accounts', '/bursar/accounts', '👥'],
    ['Receipts & history', '/bursar/receipts', '🧾'],
    ['My collections', '/bursar/my-collections', '💵'],
    ['sec', 'Expenditure & Setup'],
    ['Fee structures', '/bursar/structures', '📋'],
    ['Fee categories', '/bursar/categories', '🏷️'],
    ['School expenses', '/bursar/expenses', '📉'],
    ['Financial reports', '/bursar/reports', '📊'],
    ['sec', 'Communication'],
    ['Notifications', '/bursar/notifications', '🔔'],
  ],
  TEACHER: [
    ['Dashboard', '/teacher', '▦', true], ['My classes', '/teacher/classes', '🏫'], ['Attendance', '/teacher/attendance', '✔'], ['Marks', '/teacher/marks', '📝'],
    ['Assignments', '/teacher/assignments', '📋'], ['Timetable', '/teacher/timetable', '🕒'], ['Enquiries', '/teacher/enquiries', '✉'], ['Notifications', '/teacher/notifications', '🔔'],
  ],
  PARENT: [
    ['Dashboard', '/parent', '▦', true], ['Children', '/parent/children', '🎓'], ['Fees & Payments', '/parent/fees', '💰'], ['Attendance', '/parent/attendance', '✔'], ['Results', '/parent/results', '📝'],
    ['Performance', '/parent/performance', '📈'], ['Timetable', '/parent/timetable', '🕒'], ['Events', '/parent/events', '📣'],
    ['Notifications', '/parent/notifications', '🔔'], ['Enquiries', '/parent/enquiries', '✉'], ['My profile', '/parent/profile', '👤'],
  ],
  DEVELOPER: [
    ['Dashboard', '/developer', '▦', true], ['Errors', '/developer/errors', '🐞'], ['Logs', '/developer/logs', '📜'], ['Tests', '/developer/tests', '🧪'],
    ['Database', '/developer/database', '🗄'], ['API', '/developer/api', '🔌'], ['PWA', '/developer/pwa', '📲'], ['Sync', '/developer/sync', '🔄'],
    ['Admin accounts', '/developer/admin-accounts', '🔑'], ['Maintenance', '/developer/maintenance', '🛠'], ['Updates', '/developer/updates', '⬆'], ['Backup', '/developer/backup', '💾'], ['Audit', '/developer/audit', '🛡'],
  ],
}

export default function Shell() {
  const { user } = useAuth()
  const { school, online } = useApp()
  const nav = NAVS[user.role]
  const dev = user.role === 'DEVELOPER'
  const isAdmin = user.role === 'ADMIN'

  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sms.collapsed') === '1')
  const [unread, setUnread] = useState(0)
  const [q, setQ] = useState('')
  const [showProfileSettings, setShowProfileSettings] = useState(false)

  const loc = useLocation()
  const navigate = useNavigate()
  const base = `/${user.role.toLowerCase()}`

  const isMobile = () => window.matchMedia('(max-width: 768px)').matches
  const [mobile, setMobile] = useState(isMobile)

  useEffect(() => { setOpen(false) }, [loc.pathname])
  useEffect(() => { localStorage.setItem('sms.collapsed', collapsed ? '1' : '0') }, [collapsed])
  useEffect(() => {
    const mql = window.matchMedia('(max-width: 768px)')
    const handler = () => setMobile(mql.matches)
    mql.addEventListener('change', handler)
    return () => mql.removeEventListener('change', handler)
  }, [])
  useEffect(() => {
    if (dev || !online) return undefined
    const load = () => api.get('/notifications/unread_count/').then((r) => setUnread(r.data.count)).catch(() => {})
    load()
    const iv = setInterval(load, 60000)
    return () => clearInterval(iv)
  }, [dev, online, loc.pathname])

  const toggleSidebar = () => {
    if (mobile) setOpen((o) => !o)
    else setCollapsed((c) => !c)
  }

  const title = loc.pathname.endsWith('/profile-settings')
    ? 'Profile Settings'
    : (nav.filter((n) => n[0] !== 'sec').reduce((best, n) => (loc.pathname.startsWith(n[1]) && (!best || n[1].length > best[1].length) ? n : best), null)?.[0] || 'Dashboard')

  const submitSearch = (e) => {
    e.preventDefault()
    navigate(isAdmin ? `/admin/students?q=${encodeURIComponent(q)}` : `/teacher/classes?q=${encodeURIComponent(q)}`)
  }

  const MOBILE_TABS = [
    { label: 'Teachers', to: '/admin/teachers', icon: '👩‍🏫' },
    { label: 'Attendance', to: '/admin/attendance', icon: '✔' },
    { label: 'Results', to: '/admin/results', icon: '📝' },
    { label: 'Reports', to: '/admin/reports', icon: '🖨' },
  ]
  const activeTab = MOBILE_TABS.find((t) => loc.pathname === t.to || loc.pathname.startsWith(t.to + '/'))?.label

  return (
    <div className={`shell${collapsed ? ' collapsed' : ''}${dev ? ' dev-shell' : ''}`}>
      <aside className={`sidebar no-scrollbar${open ? ' open' : ''}`} aria-label="Main navigation" aria-hidden={mobile ? !open : collapsed}>
        <div className="sidebar-brand-row">
          <NavLink to={base} className="brand">
            {school?.logo ? <img src={mediaUrl(school.logo)} alt="" /> : <img src="/icon.svg" alt="" />}
            <span>{dev ? 'System Console' : school?.name || 'School SMS'}</span>
          </NavLink>
          <button
            type="button"
            className="icon-btn sidebar-close-btn"
            onClick={() => (mobile ? setOpen(false) : setCollapsed(true))}
            aria-label="Close navigation menu"
            title="Close navigation menu"
          >
            ✕
          </button>
        </div>

        <nav className="sidebar-nav">
          {nav.map((n, i) => n[0] === 'sec'
            ? <div key={i} className="nav-sec">{n[1]}</div>
            : <NavLink key={n[1]} to={n[1]} end={!!n[3]} className="nav-link" title={n[0]}><span className="nav-ic" aria-hidden>{n[2]}</span><span className="nav-label">{n[0]}</span></NavLink>)}
        </nav>

        {/* Clickable Profile Settings trigger opening full settings container */}
        <div className="sidenav-profile-footer">
          <button
            type="button"
            className="sidenav-profile-trigger"
            onClick={() => {
              if (mobile) setOpen(false)
              setShowProfileSettings(true)
            }}
            aria-haspopup="dialog"
            aria-expanded={showProfileSettings}
          >
            <span className="nav-ic" aria-hidden="true">⚙</span>
            <span className="sidenav-profile-trigger-text">
              <b>Profile Settings</b>
              <small>{user.full_name || user.username} · {user.role}</small>
            </span>
            <span className="sidenav-profile-trigger-chevron" aria-hidden="true">›</span>
          </button>
        </div>
      </aside>

      {open && mobile && <div className="overlay" style={{ zIndex: 25 }} onClick={() => setOpen(false)} />}

      <div className="main">
        <header className="topbar">
          <button
            type="button"
            className="icon-btn menu-btn"
            onClick={toggleSidebar}
            aria-label={mobile ? (open ? 'Close menu' : 'Open menu') : (collapsed ? 'Open navigation' : 'Collapse navigation')}
            aria-expanded={mobile ? open : !collapsed}
          >
            ☰
          </button>
          <h1>{title}</h1>
          {(isAdmin || user.role === 'TEACHER') && (
            <form onSubmit={submitSearch} role="search">
              <input
                className="input search"
                placeholder="Search students…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search students"
              />
            </form>
          )}
          {/* Admin top bar intentionally omits theme toggle, profile shortcut, and notification bell */}
          {!isAdmin && !dev && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => navigate(`${base}/notifications`)}
              aria-label={`Notifications, ${unread} unread`}
            >
              🔔{unread > 0 && <span className="dot">{unread > 99 ? '99+' : unread}</span>}
            </button>
          )}
          {/* Mobile-only top-right page header menu slot (portaled by active page) */}
          <div id="mobile-header-menu-slot" className="mobile-header-menu-slot" />
        </header>
        <main className="content"><Suspense fallback={<Skeleton rows={6} />}><Outlet /></Suspense></main>
      </div>

      {/* Profile Settings Modal (borderless, dimmer backdrop, scrollable with hidden scrollbar) */}
      {showProfileSettings && (
        <Modal
          title="Profile Settings"
          onClose={() => setShowProfileSettings(false)}
          wide
        >
          <ProfileSettingsPage embedded onClose={() => setShowProfileSettings(false)} />
        </Modal>
      )}

      {mobile && isAdmin && (
        <nav className="bottom-tabs" aria-label="Quick navigation">
          {MOBILE_TABS.map((t) => {
            const isActive = activeTab === t.label
            const cls = `bottom-tab${isActive ? ' active' : ''}`
            return (
              <a key={t.label} href={t.to} onClick={(e) => { e.preventDefault(); navigate(t.to) }} className={cls} aria-current={isActive ? 'page' : undefined}>
                <span className="bottom-tab-icon" aria-hidden>{t.icon}</span>
                <span className="bottom-tab-label">{t.label}</span>
              </a>
            )
          })}
        </nav>
      )}
    </div>
  )
}
