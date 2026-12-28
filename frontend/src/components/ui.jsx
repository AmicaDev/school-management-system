import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export const Spinner = () => <span className="spinner" role="status" aria-label="Loading" />

export function Skeleton({ rows = 4 }) {
  return <div className="stack" aria-busy="true">{Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton" style={{ height: 18, width: `${90 - i * 8}%` }} />)}</div>
}

export const Empty = ({ title = 'Nothing here yet', note, children }) => (
  <div className="state">
    <h3>{title}</h3>
    {(children || note) && <p>{children || note}</p>}
  </div>
)

export function ErrorState({ message, onRetry }) {
  return <div className="state"><h3>Offline! Check your Internet Connection</h3><p>{message}</p>{onRetry && <button className="btn" onClick={onRetry}>Try again</button>}</div>
}

export const Alert = ({ kind = 'error', children }) => (children ? <div className={`alert ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div> : null)
export const Badge = ({ value, children }) => <span className={`badge ${value || ''}`}>{children ?? value}</span>

export function TeacherCodeCell({ code }) {
  const [show, setShow] = useState(false)
  if (!code) return <span style={{ color: 'var(--muted, #888)' }}>—</span>

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
      <code
        style={{
          fontFamily: 'monospace',
          fontSize: '0.85rem',
          letterSpacing: show ? '0.05em' : '0.15em',
          background: 'var(--bg-muted, #f1f3f5)',
          padding: '2px 6px',
          borderRadius: '4px',
          userSelect: show ? 'all' : 'none',
        }}
      >
        {show ? code : '••••••••'}
      </code>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setShow((s) => !s)
        }}
        title={show ? 'Hide sign-in code' : 'Show sign-in code'}
        aria-label={show ? 'Hide sign-in code' : 'Show sign-in code'}
        style={{
          border: 'none',
          background: 'transparent',
          cursor: 'pointer',
          padding: '2px 4px',
          display: 'inline-flex',
          alignItems: 'center',
          color: 'var(--muted, #666)',
        }}
      >
        {show ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
            <line x1="1" y1="1" x2="23" y2="23" />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  )
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <>
      <div className="overlay modal-backdrop" onClick={onClose} />
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="btn ghost sm modal-close" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </>
  )
}

export function ConfirmModal({
  title = 'Confirm action',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  busy = false,
  onConfirm,
  onClose,
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="stack" style={{ gap: 16 }}>
        <div style={{ fontSize: '0.95rem', lineHeight: 1.55, color: 'var(--text)' }}>{message}</div>
        <div className="row" style={{ justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'danger' : 'save-green'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  )
}

export function PromptModal({
  title = 'Confirm deletion',
  message,
  confirmPhrase = 'DELETE PERMANENTLY',
  confirmLabel = 'Delete permanently',
  cancelLabel = 'Cancel',
  placeholder,
  busy = false,
  onConfirm,
  onClose,
}) {
  const [val, setVal] = useState('')
  const matches = !confirmPhrase || val === confirmPhrase
  return (
    <Modal title={title} onClose={onClose}>
      <form
        className="stack"
        style={{ gap: 14 }}
        onSubmit={(e) => {
          e.preventDefault()
          if (matches && !busy) onConfirm(val)
        }}
      >
        <div style={{ fontSize: '0.95rem', lineHeight: 1.55, color: 'var(--text)' }}>{message}</div>
        <div className="field">
          <label htmlFor="prompt-confirm-input">
            {confirmPhrase ? <>Type <b>{confirmPhrase}</b> to confirm *</> : 'Confirmation'}
          </label>
          <input
            id="prompt-confirm-input"
            className="input"
            autoFocus
            autoComplete="off"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            placeholder={placeholder || confirmPhrase}
          />
        </div>
        <div className="row" style={{ justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            {cancelLabel}
          </button>
          <button type="submit" className="btn danger" disabled={busy || !matches}>
            {busy ? 'Deleting…' : confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function SaveButton({
  state = 'idle', // 'idle' | 'saving' | 'saved' | 'error'
  idleLabel = 'Save Changes',
  savingLabel = 'Saving…',
  savedLabel = '✓ Saved',
  errorLabel = '✕ Not saved — Retry',
  disabled = false,
  type = 'submit',
  onClick,
  className = '',
}) {
  const label = state === 'saving' ? savingLabel : state === 'saved' ? savedLabel : state === 'error' ? errorLabel : idleLabel
  const stateCls = state === 'error' ? 'save-error' : state === 'saved' ? 'is-saved' : ''
  return (
    <button
      type={type}
      className={`btn save-green ${stateCls} ${className}`.trim()}
      disabled={disabled || state === 'saving'}
      onClick={onClick}
      aria-live="polite"
    >
      {label}
    </button>
  )
}

export function OverflowMenu({ items = [], ariaLabel = 'More actions', align = 'right' }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    const onClick = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false) }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [open])

  const visible = items.filter(Boolean)
  if (!visible.length) return null

  return (
    <div className="overflow-wrap" ref={wrapRef}>
      <button
        type="button"
        className="icon-btn overflow-trigger"
        onClick={() => setOpen((o) => !o)}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        title={ariaLabel}
      >
        <span aria-hidden="true">⋮</span>
      </button>
      {open && (
        <div className={`overflow-menu${align === 'left' ? ' align-left' : ''}`} role="menu">
          {visible.map((item, i) => {
            if (item.divider) return <div key={`d-${i}`} className="overflow-divider" />
            if (item.heading) return <div key={`h-${i}`} className="overflow-heading">{item.heading}</div>
            return (
              <button
                key={item.label || i}
                type="button"
                role="menuitem"
                className={`overflow-item${item.danger ? ' danger' : ''}${item.active ? ' active' : ''}`}
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false)
                  if (item.onClick) item.onClick()
                }}
              >
                <span className="overflow-item-label">
                  {item.icon && <span aria-hidden="true">{item.icon}</span>}
                  <span>{item.label}</span>
                </span>
                {item.badge && <span className="badge" style={{ fontSize: 11 }}>{item.badge}</span>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

/**
 * Mobile-only top-right header overflow menu (portaled into Shell's topbar slot).
 * Hidden automatically on desktop (>768px) via CSS so desktop layouts stay untouched.
 * Opens a scrollable bottom sheet with Filters/Sort controls + Reset + Page Actions.
 */
export function MobileHeaderMenu({
  title = 'Filters & Actions',
  filters = null,
  hasActiveFilters = false,
  onResetFilters,
  items = [],
  ariaLabel = 'Filters and actions',
}) {
  const [open, setOpen] = useState(false)
  const [closing, setClosing] = useState(false)
  const closeTimerRef = useRef(null)
  const [slot, setSlot] = useState(() => (typeof document !== 'undefined' ? document.getElementById('mobile-header-menu-slot') : null))

  useEffect(() => {
    if (!slot && typeof document !== 'undefined') {
      setSlot(document.getElementById('mobile-header-menu-slot'))
    }
  }, [slot])

  const closeModal = () => {
    if (!open || closing) return
    setClosing(true)
    clearTimeout(closeTimerRef.current)
    closeTimerRef.current = setTimeout(() => {
      setOpen(false)
      setClosing(false)
    }, 180)
  }

  useEffect(() => () => clearTimeout(closeTimerRef.current), [])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') closeModal() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  const handleFilterChangeCapture = (e) => {
    if (e.target && e.target.tagName === 'SELECT') {
      closeModal()
    }
  }

  const visibleItems = items.filter(Boolean)
  if (!slot || (!filters && !visibleItems.length)) return null

  return createPortal(
    <>
      <button
        type="button"
        className="icon-btn overflow-trigger mobile-header-menu-btn"
        onClick={() => { clearTimeout(closeTimerRef.current); setClosing(false); setOpen(true) }}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span aria-hidden="true">⋮</span>
        {hasActiveFilters && <span className="mobile-filter-dot" aria-hidden="true" />}
      </button>
      {open && createPortal(
        <>
          <div className={`overlay mobile-sheet-backdrop${closing ? ' closing' : ''}`} onClick={closeModal} />
          <div className={`mobile-sheet no-scrollbar${closing ? ' closing' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
            <div className="mobile-sheet-head">
              <h3>{title}</h3>
              <button type="button" className="btn ghost sm" onClick={closeModal} aria-label="Close">✕</button>
            </div>

            {filters && (
              <div className="mobile-sheet-section">
                <div className="row spread" style={{ marginBottom: 8 }}>
                  <span className="overflow-heading" style={{ padding: 0 }}>Filters & Sort</span>
                  {onResetFilters && (
                    <button
                      type="button"
                      className="btn ghost sm"
                      disabled={!hasActiveFilters}
                      onClick={() => {
                        onResetFilters()
                        closeModal()
                      }}
                      style={{ color: hasActiveFilters ? 'var(--danger)' : undefined }}
                    >
                      Reset filters
                    </button>
                  )}
                </div>
                <div className="stack" style={{ gap: 10 }} onChange={handleFilterChangeCapture}>
                  {filters}
                </div>
              </div>
            )}

            {visibleItems.length > 0 && (
              <div className="mobile-sheet-section">
                {visibleItems.map((item, i) => {
                  if (item.divider) return <div key={`md-${i}`} className="overflow-divider" />
                  if (item.heading) return <div key={`mh-${i}`} className="overflow-heading">{item.heading}</div>
                  return (
                    <button
                      key={item.label || i}
                      type="button"
                      className={`overflow-item${item.danger ? ' danger' : ''}${item.active ? ' active' : ''}`}
                      disabled={item.disabled}
                      onClick={() => {
                        closeModal()
                        if (item.onClick) item.onClick()
                      }}
                    >
                      <span className="overflow-item-label">
                        {item.icon && <span aria-hidden="true">{item.icon}</span>}
                        <span>{item.label}</span>
                      </span>
                      {item.badge && <span className="badge" style={{ fontSize: 11 }}>{item.badge}</span>}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </>,
        document.body
      )}
    </>,
    slot
  )
}

export function Tabs({ tabs, value, onChange }) {
  return <div className="tabs" role="tablist">{tabs.map((t) => <button key={t} role="tab" className="tab" aria-selected={value === t} onClick={() => onChange(t)}>{t}</button>)}</div>
}

export function Table({ columns, rows, rowKey = 'id' }) {
  return (
    <div className="table-wrap"><table className="table">
      <thead><tr>{columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={r[rowKey] ?? i}>{columns.map((c) => <td key={c.key}>{c.render ? c.render(r) : (r[c.key] ?? '—')}</td>)}</tr>)}</tbody>
    </table></div>
  )
}

export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—')
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—')
