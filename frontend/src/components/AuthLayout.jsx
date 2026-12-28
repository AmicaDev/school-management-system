import { useEffect, useState } from 'react'
import { api, items, mediaUrl } from '../services/api'

function UserAvatarIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  )
}

function HeroSlideBackdrop() {
  const [slides, setSlides] = useState([])
  const [slideIdx, setSlideIdx] = useState(0)

  useEffect(() => {
    let active = true
    api.get('/academics/hero-slides/')
      .then(({ data }) => {
        if (!active) return
        const list = items(data).slice(0, 6).filter((s) => s?.image)
        if (list.length > 0) {
          setSlides(list.map((s) => ({ id: s.id, src: mediaUrl(s.image) })))
          setSlideIdx(0)
        }
      })
      .catch(() => { /* Fall back cleanly to neutral backdrop */ })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (slides.length <= 1) return undefined
    const timer = setInterval(() => setSlideIdx((i) => (i + 1) % slides.length), 6500)
    return () => clearInterval(timer)
  }, [slides.length])

  return (
    <div className="auth-hero-bg" aria-hidden="true">
      {slides.map((s, idx) => (
        <div
          key={s.id || idx}
          className={`hero-slide${idx === slideIdx ? ' active' : ''}`}
          style={{ backgroundImage: `url("${s.src}")` }}
        />
      ))}
      <div className={`auth-hero-scrim${slides.length > 0 ? ' has-slides' : ''}`} />
    </div>
  )
}

export default function AuthLayout({ title, subtitle, icon, children }) {
  return (
    <div className="auth-wrap">
      <HeroSlideBackdrop />
      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-avatar-icon" aria-hidden="true">
            {icon || <UserAvatarIcon />}
          </div>
          <div className="auth-head">
            <h1>{title}</h1>
            {subtitle && <p className="auth-sub">{subtitle}</p>}
          </div>
          <div className="auth-body">
            {children}
          </div>
        </div>
      </main>
    </div>
  )
}
