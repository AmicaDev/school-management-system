import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../contexts/AppContext'
import { api, items, mediaUrl } from '../services/api'
import campusEmblem from '../assets/Amicable1.jpg'

const HERO_SLIDES = [
  {
    src: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=2200&q=85',
    alt: 'Students actively learning together in a bright classroom',
    eyebrow: 'A better way to learn, together',
    title: 'Welcome to School Management System.',
    lead: 'Bringing our school community together with thoughtful tools for learning, communication, and everyday school life.',
    chipTop: 'Curiosity',
    chipBottom: 'Community',
  },
  {
    src: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=2200&q=85',
    alt: 'Graduating students celebrating academic achievement',
    eyebrow: 'Tracking every milestone',
    title: 'Empowering Students & Teachers.',
    lead: 'Seamless attendance tracking, structured mark sheets, and accurate report cards for O-Level and A-Level learners.',
    chipTop: 'Excellence',
    chipBottom: 'Progress',
  },
  {
    src: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=2200&q=85',
    alt: 'Modern school classroom prepared for daily lessons',
    eyebrow: 'Connected campus operations',
    title: 'Smart Finance & Parent Portal.',
    lead: 'Transparent Day and Boarding fee management, official printable receipts, and real-time parent updates in one place.',
    chipTop: 'Transparency',
    chipBottom: 'Trust',
  },
  {
    src: campusEmblem,
    alt: 'School emblem representing wisdom and unity',
    eyebrow: 'Search for wisdom',
    title: 'Built for Our School Community.',
    lead: 'Secure role-based portals for Administrators, Bursars, Teachers, and Parents — accessible online and offline.',
    chipTop: 'Integrity',
    chipBottom: 'Unity',
  },
]

const FEATURES = [
  ['Student Management', 'Admissions, class and stream placement, parent links and a full academic history that is archived, never lost.'],
  ['Teacher Management', 'Admin-issued credentials, class teachers, subject codes and strict assignment-based access.'],
  ['Parent Portal', 'Parents sign in with a student index number and see only their own children.'],
  ['Attendance', 'Mark a class in seconds with large touch targets and exactly one state per student.'],
  ['Results', 'Spreadsheet-style mark entry with server-validated totals, grades, remarks and class positions.'],
  ['Report Cards', 'Branded PDF report cards with teacher and head teacher comments and a printed grading table.'],
  ['Timetable', 'Weekly timetables for teachers and for each child\'s class.'],
  ['Notifications', 'Academic, attendance, results, event and announcement alerts with read tracking.'],
  ['Analytics', 'Term-over-term improvement and decline, subject and class performance.'],
  ['Offline Support', 'Take attendance and enter marks without a connection; changes sync automatically.'],
  ['PWA', 'Install on phones, tablets and desktops like a native app.'],
  ['Secure Access', 'Role-based permissions enforced by the server, with audit logs for important actions.'],
]
const STEPS = ['Configure school', 'Register users', 'Manage students', 'Record attendance', 'Enter results', 'Parents monitor progress', 'Generate reports']
const SECURITY = [['Role-based access', 'Every request is checked on the server against the signed-in role and the records it may touch.'],
  ['Secure authentication', 'Hashed passwords, short-lived JWT access tokens and rotating refresh tokens.'],
  ['Audit logs', 'Sign-ins, mark and attendance submissions, configuration changes and maintenance are recorded.'],
  ['Data protection', 'Academic records are archived rather than deleted; uploads are validated and size-limited.'],
  ['Backup support', 'Standard PostgreSQL backups are documented for every deployment.']]
const LINKS = [['Home', '/#home'], ['Features', '/#features'], ['About', '/#about'], ['Contact', '/#contact']]

export function PublicHeader({ overlay = false }) {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const { theme, toggleTheme } = useApp()

  useEffect(() => {
    if (!overlay) return undefined
    const onScroll = () => setScrolled(window.scrollY > 48)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [overlay])

  return (
    <header className={`pub-head${overlay ? ' pub-head-overlay' : ''}${overlay && scrolled ? ' is-scrolled' : ''}`}>
      <div className="in">
        <Link to="/" className="brand"><img src="/icon.svg" alt="" /><span>School Management System</span></Link>
        <nav className="pub-nav desk" aria-label="Primary">
          {LINKS.map(([l, to]) => <a key={l} href={to}>{l}</a>)}
          <button className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} aria-pressed={theme === 'dark'}>{theme === 'light' ? '☾' : '☀'}<span>{theme === 'light' ? 'Dark' : 'Light'} mode</span></button>
          <Link to="/login" className="pub-login-link">Login</Link>
          <Link to="/login" className="btn primary">Get Started</Link>
        </nav>
        <button className="icon-btn drawer-pub" onClick={() => setOpen(true)} aria-label="Open navigation">☰</button>
      </div>
      {open && <><div className="overlay" onClick={() => setOpen(false)} />
        <div className="pub-drawer" role="dialog" aria-label="Navigation">
          <button className="btn ghost" style={{ alignSelf: 'flex-end' }} onClick={() => setOpen(false)} aria-label="Close">✕</button>
          {LINKS.map(([l, to]) => <a key={l} href={to} onClick={() => setOpen(false)}>{l}</a>)}
          <button className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} aria-pressed={theme === 'dark'}>{theme === 'light' ? '☾' : '☀'}<span>{theme === 'light' ? 'Dark' : 'Light'} mode</span></button>
          <Link to="/login" className="btn pub-login-btn">Login</Link><Link to="/login" className="btn primary">Get Started</Link>
        </div></>}
    </header>
  )
}

export function PublicFooter() {
  return (
    <footer className="pub-foot" id="contact"><div className="in">
      <div className="cols">
        <div><b>School Management System</b><p>Connecting administrators, teachers and parents.</p></div>
        <div className="stack"><a href="/#about">About</a><br /><a href="/#contact">Contact</a><br /><a href="/#features">Features</a><br /><Link to="/login">Login</Link></div>
        <div className="stack"><Link to="/privacy">Privacy</Link><br /><Link to="/terms">Terms</Link></div>
      </div>
      <small>Version {__APP_VERSION__} · Contact your school administrator for access.</small>
    </div></footer>
  )
}

export default function Home() {
  const [slides, setSlides] = useState(HERO_SLIDES)
  const [slideIdx, setSlideIdx] = useState(0)

  useEffect(() => {
    let active = true
    api.get('/academics/hero-slides/')
      .then(({ data }) => {
        if (!active) return
        const list = items(data).slice(0, 6)
        if (list.length > 0) {
          setSlides(list.map((s, idx) => {
            const fallback = HERO_SLIDES[idx % HERO_SLIDES.length]
            return {
              id: s.id,
              src: mediaUrl(s.image),
              alt: s.title || fallback.alt,
              eyebrow: s.eyebrow || fallback.eyebrow,
              title: s.title || fallback.title,
              lead: s.lead || fallback.lead,
            }
          }))
          setSlideIdx(0)
        }
      })
      .catch(() => { /* Keep default built-in slides if unavailable */ })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (slideIdx >= slides.length && slides.length > 0) setSlideIdx(0)
  }, [slideIdx, slides.length])

  useEffect(() => {
    if (slides.length <= 1) return undefined
    const timer = setInterval(() => setSlideIdx((i) => (i + 1) % slides.length), 6500)
    return () => clearInterval(timer)
  }, [slides.length])

  const activeSlide = slides[slideIdx] || slides[0]

  return (
    <>
      <PublicHeader overlay />
      <section
        className="hero hero-carousel"
        id="home"
        aria-roledescription="carousel"
        aria-label="Featured school highlights"
      >
        <div className="hero-slides" aria-hidden="true">
          {slides.map((s, idx) => (
            <div
              key={s.id || `${s.title}-${idx}`}
              className={`hero-slide${idx === slideIdx ? ' active' : ''}`}
              style={{
                backgroundImage: `linear-gradient(rgba(0, 0, 0, .44), rgba(0, 0, 0, .48)), url("${s.src}")`,
              }}
            />
          ))}
        </div>

        <div className="in">
          <div className="hero-copy" key={`copy-${slideIdx}`}>
            <span className="eyebrow">{activeSlide.eyebrow}</span>
            <h1>{activeSlide.title}</h1>
            <p className="lead">{activeSlide.lead}</p>
            <div className="row">
              <Link to="/login" className="btn primary lg">Sign in</Link>
              <a href="/#features" className="btn lg">Explore School <span aria-hidden="true">↗</span></a>
            </div>
          </div>
        </div>

        {slides.length > 1 && (
          <div className="hero-dots" role="tablist" aria-label="Choose slide">
            {slides.map((s, idx) => (
              <button
                key={s.id || `${s.title}-${idx}`}
                type="button"
                role="tab"
                aria-selected={idx === slideIdx}
                aria-label={`Slide ${idx + 1}: ${s.title}`}
                className={`hero-dot${idx === slideIdx ? ' active' : ''}`}
                onClick={() => setSlideIdx(idx)}
              />
            ))}
          </div>
        )}
      </section>
      <section className="section public-section" id="features"><div className="in">
        <span className="eyebrow">Made for school life</span>
        <h2>Everything your school needs, in one place.</h2>
        <p className="section-intro">Simple, connected tools help your community stay informed and focus on what matters: learning.</p>
        <div className="grid cols-3">{FEATURES.map(([t, d]) => <div className="feat" key={t}><b>{t}</b><span className="muted">{d}</span></div>)}</div>
      </div></section>
      <section className="section alt public-section"><div className="in"><span className="eyebrow">A smoother school day</span><h2>Made to work together.</h2><p className="section-intro">From the first school setup to the moments families celebrate progress, each step has a place.</p><ol className="steps">{STEPS.map((s) => <li key={s}>{s}</li>)}</ol></div></section>
      <section className="section public-section" id="about"><div className="in">
        <span className="eyebrow">Designed around your community</span>
        <h2>Built for trust, shaped for learning.</h2>
        <p className="section-intro">Clear roles and responsible safeguards help make school information easier to manage with confidence.</p>
        <div className="grid cols-3">{SECURITY.map(([t, d]) => <div className="feat" key={t}><b>{t}</b><span className="muted">{d}</span></div>)}</div>
      </div></section>
      <section className="section public-section"><div className="in"><div className="cta glass-card"><span className="eyebrow">Your school, in sync</span><h2>Let’s make room for what matters.</h2><p>Sign in with the account your school administrator created for you.</p><Link to="/login" className="btn lg">Get started <span aria-hidden="true">→</span></Link></div></div></section>
      <PublicFooter />
    </>
  )
}

export function Legal({ kind }) {
  const privacy = kind === 'privacy'
  return (
    <>
      <PublicHeader />
      <section className="section"><div className="in" style={{ maxWidth: 760 }}>
        <h1>{privacy ? 'Privacy' : 'Terms of use'}</h1>
        {privacy ? <>
          <p>This system stores student, parent and teacher records on the school's own database. Access is limited by role: parents see only their own children, and teachers only their assigned classes.</p>
          <p>Important actions are written to an audit log. Passwords are stored as one-way hashes. The school decides how long records are kept and who may export them.</p>
          <p>Schools should replace this summary with their own policy that reflects local data-protection law.</p>
        </> : <>
          <p>Accounts are issued by the school administrator and are personal. Do not share your password.</p>
          <p>Academic information is confidential and may be used only for the education and welfare of the learner.</p>
          <p>Schools should replace this summary with terms that reflect their own policies.</p>
        </>}</div></section>
      <PublicFooter />
    </>
  )
}
