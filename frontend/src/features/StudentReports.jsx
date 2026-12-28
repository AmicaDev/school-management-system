import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, downloadFile, errorMessage, items, mediaUrl } from '../services/api'
import { useFetch } from '../hooks/useFetch'
import { useApp, emitToast } from '../contexts/AppContext'
import { Alert, Empty, ErrorState, MobileHeaderMenu, OverflowMenu, Skeleton } from '../components/ui'

const GRADING_SCALE = [
  { range: '80 – 100', grade: 'A', remark: 'EXCELLENT' },
  { range: '70 – 79', grade: 'B', remark: 'VERY GOOD' },
  { range: '60 – 69', grade: 'C', remark: 'GOOD' },
  { range: '50 – 59', grade: 'D', remark: 'FAIR' },
  { range: '0 – 49', grade: 'E', remark: 'POOR' },
]

const A_LEVEL_GRADING_SCALE = [
  { range: '80 – 100', grade: 'A', points: 6, remark: 'EXCELLENT' },
  { range: '70 – 79', grade: 'B', points: 5, remark: 'VERY GOOD' },
  { range: '60 – 69', grade: 'C', points: 4, remark: 'GOOD' },
  { range: '50 – 59', grade: 'D', points: 3, remark: 'FAIR' },
  { range: '40 – 49', grade: 'E', points: 2, remark: 'PASS' },
  { range: '35 – 39', grade: 'O', points: 1, remark: 'SUB PASS' },
  { range: '0 – 34', grade: 'F', points: 0, remark: 'FAIL' },
]

const IDENTIFIER_SCALE = [
  { ident: '3', range: '2.5 – 3.0', desc: 'OUTSTANDING' },
  { ident: '2', range: '1.5 – 2.4', desc: 'MODERATE' },
  { ident: '1', range: '1.0 – 1.4', desc: 'BASIC' },
]

function getIdentifierInfo(c1) {
  if (c1 == null) return { ident: '—', desc: '—', num: null }
  const raw = Math.round(Number(c1))
  if (raw <= 1) return { ident: 1, desc: 'BASIC', num: 1 }
  if (raw === 2) return { ident: 2, desc: 'MODERATE', num: 2 }
  return { ident: 3, desc: 'OUTSTANDING', num: 3 }
}

function gradePreview(tot) {
  if (tot == null || tot === '' || tot === '-' || tot === '—') return ''
  const n = Number(String(tot).replace('%', ''))
  if (isNaN(n)) return ''
  if (n >= 80) return 'A'
  if (n >= 70) return 'B'
  if (n >= 60) return 'C'
  if (n >= 50) return 'D'
  return 'E'
}

function remarkPreview(g) {
  return { A: 'EXCELLENT', B: 'VERY GOOD', C: 'GOOD', D: 'FAIR', E: 'POOR' }[g] || ''
}

const normCode = (k) => String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, '')

const isMidTermKey = (k) => {
  const n = normCode(k)
  return n === 'MID' || n === 'MIDTERM' || n === 'MT' || n.includes('MID')
}

const isEotKey = (k) => {
  const n = normCode(k)
  return n === 'FINAL' || n === 'EOT' || n === 'END' || n.includes('ENDOFTERM') || n.includes('FINAL') || n.includes('EOT')
}

const isBotKey = (k) => {
  const n = normCode(k)
  return n === 'BOT' || n.includes('BEGINNINGOFTERM') || n.includes('BOT') || n.includes('BEGIN')
}

// Look up a component value case-insensitively across raw_components and components objects.
// Exam type codes (BOT, MID, FINAL, etc.) may arrive with varying key casing.
const compVal = (objs, ...cands) => {
  for (const obj of objs) {
    if (!obj || typeof obj !== 'object') continue
    for (const cand of cands) {
      if (obj[cand] != null) return Number(obj[cand])
      const ik = Object.keys(obj).find((k) => normCode(k) === normCode(cand))
      if (ik && obj[ik] != null) return Number(obj[ik])
    }
  }
  return null
}

export const STANDARD_A_LEVEL_SUBJECTS = [
  { name: 'MATHEMATICS', keys: ['MATHEMATICS', 'MATH', 'MTC'] },
  { name: 'CHEMISTRY', keys: ['CHEMISTRY', 'CHEM'] },
  { name: 'BIOLOGY', keys: ['BIOLOGY', 'BIO'] },
  { name: 'PHYSICS', keys: ['PHYSICS', 'PHY'] },
  { name: 'HISTORY', keys: ['HISTORY', 'HIST'] },
  { name: 'GEOGRAPHY', keys: ['GEOGRAPHY', 'GEOG', 'GEO'] },
  { name: 'DIVINITY', keys: ['DIVINITY', 'DIV', 'CRE', 'IRE', 'RELIGIOUS'] },
  { name: 'ENTREPRENUERSHIP', keys: ['ENTREPRENUERSHIP', 'ENTREPRENEURSHIP', 'ENT'] },
  { name: 'AGRICULTURE', keys: ['AGRICULTURE', 'AGRIC', 'AGR'] },
  { name: 'LUGANDA', keys: ['LUGANDA', 'LUG'] },
  { name: 'FOODS & NUTRITION', keys: ['FOODSANDNUTRITION', 'FOODNUTRITION', 'FOODS', 'FN'] },
  { name: 'FINE ART', keys: ['FINEART', 'ART'] },
  { name: 'G. P', keys: ['GP', 'GENERALPAPER', 'GENERAL'] },
  { name: 'I.C. T', keys: ['ICT', 'SUBICT', 'SUBSIDIARYICT', 'COMPUTER'] },
  { name: 'SUB.MATHEMATICS', keys: ['SUBMATHEMATICS', 'SUBSIDIARYMATH', 'SUBSIDIARYMATHEMATICS', 'SUBMATH'] },
]

export function checkIsALevel(...vals) {
  const combined = vals.filter(Boolean).map(String).join(' ').toLowerCase()
  if (!combined) return false
  return (
    /\b(s\.?[56]|senior\s*(?:5|6|five|six|v|vi)|form\s*(?:5|6|v|vi)|a[\s\-_']?level|advanced\s*level|hsc)\b/i.test(combined) ||
    combined.includes('senior five') ||
    combined.includes('senior six') ||
    combined.includes('s.5') ||
    combined.includes('s.6') ||
    combined.includes('s5') ||
    combined.includes('s6')
  )
}

export function ALevelReportCard({ student, school, className, isMidTerm = false }) {
  const report = student.report || {}
  const subjects = report.subjects || []
  const logoSrc = '/school_logo.png'

  const norm = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '')
  const matchedKeys = new Set()

  const displaySubjects = STANDARD_A_LEVEL_SUBJECTS.map((std) => {
    const found = subjects.find((s) => {
      const sName = norm(s.subject)
      const sCode = norm(s.code)
      return std.keys.some((k) => norm(k) === sName || (sCode && norm(k) === sCode))
    })
    if (found) {
      const k = found.subject_id != null ? String(found.subject_id) : found.subject
      matchedKeys.add(k)
      return { ...found, displayName: std.name }
    }
    return { subject: std.name, displayName: std.name, isPlaceholder: true }
  })

  // Append any extra subjects student has that aren't in the standard 15 (e.g. ECONOMICS, LITERATURE)
  subjects.forEach((s) => {
    const k = s.subject_id != null ? String(s.subject_id) : s.subject
    if (!matchedKeys.has(k)) {
      displaySubjects.push({ ...s, displayName: s.subject?.toUpperCase() })
    }
  })

  const studentActualSubjects = subjects.filter((s) => !s.isPlaceholder && (s.total != null || (s.papers && Object.keys(s.papers).length > 0) || s.grade || s.eot_score != null || s.mid_score != null))
  const combSubjects = (studentActualSubjects.length > 0 ? studentActualSubjects : subjects).slice(0, 4)

  const studentName = (student.name || `${student.first_name || ''} ${student.last_name || ''}`.trim() || student.full_name || '').toUpperCase()
  const studentClass = (className || report.class_name || student.class_name || student.stream_label || 'SENIOR FIVE').toUpperCase()

  return (
    <article className="a-level-report-card">
      {/* Top Header matching reference image */}
      <div className="al-header">
        <div className="al-logo-wrap">
          <img
            src={logoSrc}
            alt="School Crest"
            className="al-logo"
            onError={(e) => { e.target.style.display = 'none' }}
          />
        </div>
        <div className="al-title-area">
          <h2 className="al-school-name">{school?.name || 'SCHOOL MANAGEMENT SYSTEM'}</h2>
          <div className="al-school-location">THE SCHOOL ADDRESS</div>
          <div className="al-school-meta">
            <span>P.O.BOX KAMPALA UGANDA</span>
            <span className="al-school-phone">TEL:School contanct</span>
          </div>
          <div className="al-motto">**School motto**</div>
        </div>
      </div>

      <div className="al-divider-line" />

      {/* Card Term Title */}
      <div className="al-term-title">
        <u>
          {isMidTerm
            ? `MID-TERM A'LEVEL REPORT CARD ${(report.term_name || 'THREE').toUpperCase()} ${report.year_name || '2026'}`
            : `END OF TERM ${(report.term_name || 'THREE').toUpperCase()} A'LEVEL REPORT CARD ${report.year_name || '2026'}`}
        </u>
      </div>

      {/* Student Details */}
      <div className="al-student-bio">
        <div><b>NAME:</b> &nbsp;{studentName}</div>
        <div><b>CLASS:</b> &nbsp;{studentClass}</div>
      </div>

      {/* Performance Records Title */}
      <div className="al-section-heading">PERFORMANCE RECORDS</div>

      {/* Performance Records Table */}
      <table className="al-table">
        <thead>
          <tr>
            <th rowSpan="2" style={{ width: '31%', textAlign: 'left' }}>SUBJECT</th>
            <th colSpan="3" style={{ width: '27%', textAlign: 'center' }}>SCORES</th>
            <th rowSpan="2" style={{ width: '13%', textAlign: 'center' }}>GRADE</th>
            <th rowSpan="2" style={{ width: '17%', textAlign: 'center' }}>COMMENT</th>
            <th rowSpan="2" style={{ width: '12%', textAlign: 'center' }}>INITIALS</th>
          </tr>
          <tr>
            <th style={{ width: '9%', textAlign: 'center' }}>PP1</th>
            <th style={{ width: '9%', textAlign: 'center' }}>PP2</th>
            <th style={{ width: '9%', textAlign: 'center' }}>PP3</th>
          </tr>
        </thead>
        <tbody>
          {displaySubjects.map((sub, i) => {
            const papersObj = sub.papers || {}
            const allComps = { ...(sub.raw_components || {}), ...(sub.components || {}) }

            const getPaper = (n) => {
              if (sub.isPlaceholder) return null
              if (papersObj[n] != null) return Number(papersObj[n])
              if (papersObj[String(n)] != null) return Number(papersObj[String(n)])
              const targets = [`PP${n}`, `P${n}`, `PAPER${n}`, `PAPER_${n}`, `PAPER ${n}`, `PP_${n}`, `${n}`]
              for (const [k, v] of Object.entries(allComps)) {
                const clean = k.toUpperCase().replace(/[^A-Z0-9]/g, '')
                if (targets.some((t) => t.replace(/[^A-Z0-9]/g, '') === clean)) {
                  const num = Number(v)
                  if (!isNaN(num)) return num
                }
              }
              return null
            }

            let pp1 = getPaper(1)
            let pp2 = getPaper(2)
            let pp3 = getPaper(3)

            if (pp1 == null && pp2 == null && pp3 == null && !sub.isPlaceholder) {
              if (sub.total != null && !isNaN(Number(sub.total))) {
                pp1 = Number(sub.total)
              } else if (sub.eot_score != null && !isNaN(Number(sub.eot_score))) {
                pp1 = Number(sub.eot_score)
              } else if (sub.mid_score != null && !isNaN(Number(sub.mid_score))) {
                pp1 = Number(sub.mid_score)
              }
            }

            const recScores = [pp1, pp2, pp3].filter((val) => val != null && !isNaN(val) && val !== '')
            // Paper averaging:
            // GRADE = (sum of marks of recorded papers) / (number of recorded papers)
            const avgScore = recScores.length > 0
              ? Math.round(recScores.reduce((a, b) => a + Number(b), 0) / recScores.length)
              : null

            // A-Level Standard scale mapped to the calculated average:
            // 80 – 100: A (EXCELLENT)
            // 70 – 79: B (VERY GOOD)
            // 60 – 69: C (GOOD)
            // 50 – 59: D (FAIR)
            // 0 – 49: E (POOR)
            const grade = avgScore != null ? gradePreview(avgScore) : (sub.grade || '')
            const comment = grade ? remarkPreview(grade) : (sub.remark || '')
            const initials = sub.teacher_initials || sub.initials || (recScores.length > 0 ? 'KM' : '')

            return (
              <tr key={sub.displayName || sub.subject_id || i}>
                <td className="al-sub-name">{sub.displayName}</td>
                <td className="al-center">{pp1 != null ? pp1 : ''}</td>
                <td className="al-center">{pp2 != null ? pp2 : ''}</td>
                <td className="al-center">{pp3 != null ? pp3 : ''}</td>
                <td className="al-center" style={{ fontWeight: 800 }}>{grade}</td>
                <td className="al-center" style={{ fontWeight: 600 }}>{comment}</td>
                <td className="al-center">{initials}</td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {/* Subject Combination Box */}
      <div className="al-comb-heading">SUBJECT COMBINATION</div>
      <table className="al-comb-table">
        <tbody>
          <tr>
            <td style={{ width: '20%' }}></td>
            {[0, 1, 2, 3].map((idx) => (
              <td key={idx} style={{ width: '20%', textAlign: 'center', fontWeight: 700 }}>
                {combSubjects[idx]?.code || combSubjects[idx]?.subject?.slice(0, 5).toUpperCase() || ''}
              </td>
            ))}
          </tr>
          <tr>
            <td style={{ width: '20%', fontWeight: 800 }}>POINTS</td>
            {[0, 1, 2, 3].map((idx) => {
              const sub = combSubjects[idx]
              let pts = ''
              if (sub) {
                const rec = [sub.papers?.[1], sub.papers?.[2], sub.papers?.[3]].filter((v) => v != null && !isNaN(v))
                const avg = rec.length ? rec.reduce((a, b) => a + Number(b), 0) / rec.length : (sub.total != null ? Number(sub.total) : null)
                const g = avg != null ? gradePreview(avg) : sub.grade
                pts = g === 'A' ? 6 : g === 'B' ? 5 : g === 'C' ? 4 : g === 'D' ? 3 : g === 'E' ? 2 : ''
              }
              return (
                <td key={idx} style={{ width: '20%', textAlign: 'center', fontWeight: 800 }}>
                  {pts}
                </td>
              )
            })}
          </tr>
        </tbody>
      </table>

      {/* Remarks & Signatures with Dotted Lines */}
      <div className="al-remarks-area">
        <div className="al-remark-line">
          <b>CLASS TEACHER'S REMARKS:</b> &nbsp;
          <span>{report.teacher_comment || ''}</span>
          <span className="al-dots"></span>
        </div>
        <div className="al-sign-line">
          <b>SIGN:</b>
          <span className="al-dots"></span>
        </div>
        <div className="al-remark-line" style={{ marginTop: 4 }}>
          <b>HEADTEACHER'S REMARKS:</b> &nbsp;
          <span>{report.head_comment || ''}</span>
          <span className="al-dots"></span>
        </div>
        <div className="al-sign-line">
          <b>SIGN:</b>
          <span className="al-dots"></span>
        </div>
      </div>
    </article>
  )
}

export function SingleReportCard({ student, school, className }) {
  const report = student.report || {}
  const isALevel = checkIsALevel(
    className,
    report.class_name,
    student.class_name,
    student.stream_label,
    student.stream_name,
    student.class_obj?.name,
    student.grade_level
  )
  if (isALevel) {
    return <ALevelReportCard student={student} school={school} className={className} isMidTerm={false} />
  }

  const subjects = report.subjects || []

  const logoSrc = '/school_logo.png'
  const studentPhoto = student.photo ? mediaUrl(student.photo) : null

  return (
    <article className="report-card-print-page">
      {/* Top Header */}
      <div className="rc-header">
        <div>
          <img src={logoSrc} alt="School Crest" className="rc-logo" onError={(e) => { e.target.style.display = 'none' }} />
        </div>
        <div className="rc-title-area">
          <h2 className="rc-school-name">{school?.name || 'SCHOOL MANAGEMENT SYSTEM'}</h2>
          <div className="rc-school-location">THE SCHOOL ADDRESS</div>
          <div className="rc-school-meta">
            <span>P.O.BOX KAMPALA UGANDA</span>
            <span className="rc-school-phone">TEL:The school contact</span>
          </div>
          <div className="rc-motto">**The School Motto**</div>
          <div className="rc-term-title">
            <u>END OF TERM {(report.term_name || 'TWO').toUpperCase()} ASSESSMENT REPORT CARD {report.year_name || '2027'}</u>
          </div>
        </div>
        <div>
          {studentPhoto ? (
            <img src={studentPhoto} alt={student.name} className="rc-photo" />
          ) : (
            <div className="rc-photo-placeholder">STUDENT<br />PHOTO</div>
          )}
        </div>
      </div>

      {/* Student Details */}
      {isALevel ? (
        <>
          <div className="rc-card-banner">
            UGANDA ADVANCED CERTIFICATE OF EDUCATION (A-LEVEL) REPORT
          </div>
          <div className="rc-meta-grid">
            <div className="rc-meta-item">
              <span className="lbl">Student Name</span>
              <span className="val">{student.name}</span>
            </div>
            <div className="rc-meta-item">
              <span className="lbl">Index Number</span>
              <span className="val">{student.index_no}</span>
            </div>
            <div className="rc-meta-item">
              <span className="lbl">Candidate No.</span>
              <span className="val">{student.candidate_no || '—'}</span>
            </div>
            <div className="rc-meta-item">
              <span className="lbl">Gender</span>
              <span className="val">{student.gender === 'M' ? 'Male' : student.gender === 'F' ? 'Female' : '—'}</span>
            </div>
            <div className="rc-meta-item">
              <span className="lbl">Class / Stream</span>
              <span className="val">{student.stream_label || report.class_name || '—'}</span>
            </div>
            <div className="rc-meta-item">
              <span className="lbl">Academic Year</span>
              <span className="val">{report.year_name || '2026'}</span>
            </div>
            <div className="rc-meta-item">
              <span className="lbl">Term</span>
              <span className="val">{report.term_name || 'Term 1'}</span>
            </div>
            <div className="rc-meta-item">
              <span className="lbl">Class Position</span>
              <span className="val">{report.position ? `${report.position.rank} of ${report.position.out_of}` : (student.position ? `${student.position} in stream` : '—')}</span>
            </div>
          </div>
        </>
      ) : (
        <div className="rc-student-bio">
          <div><b>NAME:</b> {student.name?.toUpperCase()}</div>
          <div><b>CLASS:</b> {(report.class_name || student.stream_label || '').toUpperCase()}</div>
        </div>
      )}

      {/* Performance Records Section Heading */}
      <div className="rc-section-heading">PERFORMANCE RECORDS</div>

      {/* Performance Table */}
      {isALevel ? (
        <table className="rc-table">
          <thead>
            <tr>
              <th style={{ width: '32%', textAlign: 'left' }}>SUBJECT</th>
              <th style={{ width: '15%' }}>PAPERS (PP1/PP2/PP3)</th>
              <th style={{ width: '10%' }}>TOTAL %</th>
              <th style={{ width: '10%' }}>GRADE</th>
              <th style={{ width: '10%' }}>POINTS</th>
              <th style={{ width: '15%' }}>REMARK</th>
              <th style={{ width: '8%' }}>INITIALS</th>
            </tr>
          </thead>
          <tbody>
            {subjects.length ? subjects.map((sub, i) => {
              const compCodes = Object.keys(sub.components || {})
              const papersStr = compCodes.length ? compCodes.map((c) => `${c}: ${sub.components[c]}%`).join(', ') : '—'
              const pts = sub.grade === 'A' ? 6 : sub.grade === 'B' ? 5 : sub.grade === 'C' ? 4 : sub.grade === 'D' ? 3 : sub.grade === 'E' ? 2 : sub.grade === 'O' ? 1 : 0
              return (
                <tr key={i}>
                  <td className="sub-name">{sub.subject}</td>
                  <td>{papersStr}</td>
                  <td><b>{sub.total}%</b></td>
                  <td><b>{sub.grade}</b></td>
                  <td>{pts}</td>
                  <td>{sub.remark}</td>
                  <td>KM</td>
                </tr>
              )
            }) : (
              <tr><td colSpan={7} style={{ textAlign: 'center', padding: 12 }}>No assessment marks recorded for this term.</td></tr>
            )}
            <tr className="total-row">
              <td colSpan={2} style={{ textAlign: 'right' }}>OVERALL TOTAL / AVERAGE:</td>
              <td><b>{report.average != null ? `${report.average}%` : `${student.average || 0}%`}</b></td>
              <td><b>{report.grade || student.grade || '—'}</b></td>
              <td colSpan={3} style={{ textAlign: 'left', paddingLeft: 8 }}>
                <b>Rank: {report.position ? `${report.position.rank} / ${report.position.out_of}` : '—'}</b>
              </td>
            </tr>
          </tbody>
        </table>
      ) : (
        /* O-Level Template matching the reference format:
           SUBJECT | Mid-term (20) | C1 | AVG | IDENT | DESCRIPTOR | 80% | 100% | GRADE | REMARK | TEACHER'S INITIALS */
        <table className="rc-table">
          <thead>
            <tr>
              <th style={{ width: '23%', textAlign: 'left' }}>SUBJECT</th>
              <th style={{ width: '8%' }}>Mid-term</th>
              <th style={{ width: '7%' }}>C1</th>
              <th style={{ width: '7%' }}>AVG</th>
              <th style={{ width: '7%' }}>IDENT</th>
              <th style={{ width: '16%' }}>DESCRIPTOR</th>
              <th style={{ width: '8%' }}>80%</th>
              <th style={{ width: '8%' }}>100%</th>
              <th style={{ width: '7%' }}>GRADE</th>
              <th style={{ width: '11%' }}>REMARK</th>
              <th style={{ width: '8%' }}>TEACHER'S<br />INITIALS</th>
            </tr>
          </thead>
          <tbody>
            {(() => {
              const identList = []
              const avgList = []
              const rows = subjects.length ? subjects.map((sub, i) => {
                const rawComps = sub.raw_components || {}
                const comps = sub.components || {}
                const allComps = { ...comps, ...rawComps }

                let midVal = sub.mid_score != null ? Number(sub.mid_score) : null
                let eotVal = sub.eot_score != null ? Number(sub.eot_score) : null
                let botVal = null

                for (const [k, v] of Object.entries(allComps)) {
                  if (v == null || v === '') continue
                  const num = Number(v)
                  if (isNaN(num)) continue
                  if (isMidTermKey(k)) {
                    if (midVal == null) midVal = num
                  } else if (isEotKey(k)) {
                    if (eotVal == null) eotVal = num
                  } else if (isBotKey(k)) {
                    if (botVal == null) botVal = num
                  }
                }

                // Continuous assessment score: Mid-Term marks entered out of 20 (BOT excluded)
                let col20 = midVal != null ? midVal : (sub.mid_score != null ? Number(sub.mid_score) : (botVal != null ? botVal : null))
                let col80 = eotVal != null ? eotVal : (sub.eot_score != null ? Number(sub.eot_score) : null)

                if (col80 == null && col20 == null && sub.total != null) {
                  const totNum = Number(sub.total)
                  if (totNum > 20) {
                    col80 = totNum
                  } else {
                    col20 = totNum
                  }
                }

                // 100% column: Mid-Term (out of 20) + End of term (out of 80) = FINAL RESULTS out of 100
                // BOT is completely excluded from the 100% final score
                const final100 = col20 != null && col80 != null
                  ? (col20 + col80)
                  : (col80 != null ? col80 : (col20 != null ? col20 : (sub.total != null ? Number(sub.total) : null)))

                // C1 calculated as ((marks obtained/20)*3)
                const c1Raw = sub.c1 != null
                  ? Number(sub.c1)
                  : (col20 != null ? (col20 / 20.0) * 3.0 : (comps['C1'] != null ? Number(comps['C1']) : null))
                const c1 = c1Raw != null ? Number(c1Raw.toFixed(1)) : null

                // AVG: Continuous assessment score (C1 from Mid-Term out of 20)
                const avgRaw = sub.avg != null ? Number(sub.avg) : c1
                const avg = avgRaw != null ? Number(avgRaw.toFixed(1)) : null
                if (avg != null) avgList.push(avg)

                // IDENT is AVG (or C1) rounded to nearest integer (0-1: BASIC, 2: MODERATE, 3: OUTSTANDING)
                const subIdInfo = getIdentifierInfo(avg != null ? avg : c1)
                if (subIdInfo.num != null) identList.push(subIdInfo.num)

                const initials = sub.teacher_initials || sub.initials || 'KM'
                const finalGrade = (sub.grade && sub.grade !== '-' && sub.grade !== '—')
                  ? sub.grade
                  : (final100 != null ? gradePreview(final100) : '')
                const finalRemark = (sub.remark && sub.remark !== '-' && sub.remark !== '—')
                  ? sub.remark
                  : (finalGrade ? remarkPreview(finalGrade) : '')

                return (
                  <tr key={i}>
                    <td className="sub-name">{sub.subject}</td>
                    <td>{col20 != null ? col20 : ''}</td>
                    <td>{c1 != null ? c1 : ''}</td>
                    <td>{avg != null ? avg : ''}</td>
                    <td><b>{subIdInfo.ident !== '—' ? subIdInfo.ident : ''}</b></td>
                    <td style={{ fontSize: '9px', textAlign: 'center', fontWeight: 600 }}>{subIdInfo.desc !== '—' ? subIdInfo.desc : ''}</td>
                    <td>{col80 != null ? col80 : ''}</td>
                    <td><b>{final100 != null ? `${final100}` : ''}</b></td>
                    <td><b>{finalGrade}</b></td>
                    <td>{finalRemark}</td>
                    <td>{initials}</td>
                  </tr>
                )
              }) : (
                <tr><td colSpan={11} style={{ textAlign: 'center', padding: 12 }}>No assessment marks recorded for this term.</td></tr>
              )

              const overallAvgVal = report.average != null
                ? report.average
                : (avgList.length ? (avgList.reduce((a, b) => a + b, 0) / avgList.length).toFixed(1) : '')

              return (
                <>
                  {rows}
                  <tr className="total-row">
                    <td style={{ fontWeight: 700, textAlign: 'left' }}>AVERAGE</td>
                    <td></td>
                    <td></td>
                    <td style={{ fontWeight: 700 }}>{overallAvgVal}</td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td></td>
                  </tr>
                </>
              )
            })()}
          </tbody>
        </table>
      )}

      {/* Summary Competency Box for A-Level */}
      {isALevel && (() => {
        const identList = []
        subjects.forEach((sub) => {
          const rawComps = sub.raw_components || {}
          const comps = sub.components || {}
          const botVal = compVal([rawComps, comps], 'BOT', 'BEGINNING_OF_TERM', 'B_O_T')
          const midVal = compVal([rawComps, comps], 'MID', 'MIDTERM', 'MID_TERM', 'M_T', 'MID-TERM')
          const col20 = midVal != null ? midVal : null
          const c1Raw = sub.c1 != null ? Number(sub.c1) : (col20 != null ? (col20 / 20.0) * 3.0 : (comps['C1'] != null ? Number(comps['C1']) : null))
          const c1 = c1Raw != null ? Number(c1Raw.toFixed(1)) : null
          const c2Raw = sub.c2 != null ? Number(sub.c2) : (botVal != null ? (botVal / 20.0) * 3.0 : c1)
          const c2 = c2Raw != null ? Number(c2Raw.toFixed(1)) : c1
          const avgRaw = (c1 != null && c2 != null) ? (c1 + c2) / 2.0 : (c1 != null ? c1 : c2)
          const avg = avgRaw != null ? Number(avgRaw.toFixed(1)) : null
          const subIdInfo = getIdentifierInfo(avg != null ? avg : c1)
          if (subIdInfo.num != null) identList.push(subIdInfo.num)
        })
        const overallIdentSum = identList.length ? identList.reduce((acc, v) => acc + v, 0) : '—'

        return (
          <div className="rc-summary-grid">
            <div className="rc-summary-item">
              <div className="s-lbl">Overall Average</div>
              <div className="s-val">{report.average != null ? `${report.average}%` : `${student.average || 0}%`}</div>
            </div>
            <div className="rc-summary-item">
              <div className="s-lbl">Overall Grade</div>
              <div className="s-val">{report.grade || student.grade || '—'}</div>
            </div>
            <div className="rc-summary-item">
              <div className="s-lbl">Overall Identifier</div>
              <div className="s-val">{overallIdentSum}</div>
            </div>
            <div className="rc-summary-item">
              <div className="s-lbl">Overall Achievement</div>
              <div className="s-val" style={{ fontSize: '11px', lineHeight: 1.2 }}>
                &nbsp;
              </div>
            </div>
          </div>
        )
      })()}

      {/* Summary Strip for O-Level matching the reference image */}
      {!isALevel && (() => {
        const identList = []
        subjects.forEach((sub) => {
          const rawComps = sub.raw_components || {}
          const comps = sub.components || {}
        const botVal = compVal([rawComps, comps], 'BOT', 'BEGINNING_OF_TERM', 'B_O_T')
        const midVal = compVal([rawComps, comps], 'MID', 'MIDTERM', 'MID_TERM', 'M_T', 'MID-TERM')
        const col20 = midVal != null ? midVal : null
          const c1Raw = sub.c1 != null ? Number(sub.c1) : (col20 != null ? (col20 / 20.0) * 3.0 : (comps['C1'] != null ? Number(comps['C1']) : null))
          const c1 = c1Raw != null ? Number(c1Raw.toFixed(1)) : null
          const c2Raw = sub.c2 != null ? Number(sub.c2) : (botVal != null ? (botVal / 20.0) * 3.0 : null)
          const c2 = c2Raw != null ? Number(c2Raw.toFixed(1)) : null
          const avgRaw = (c1 != null && c2 != null) ? (c1 + c2) / 2.0 : (c1 != null ? c1 : c2)
          const avg = avgRaw != null ? Number(avgRaw.toFixed(1)) : null
          const subIdInfo = getIdentifierInfo(avg != null ? avg : c1)
          if (subIdInfo.num != null) identList.push(subIdInfo.num)
        })
        const overallIdentSum = identList.length ? identList.reduce((acc, v) => acc + v, 0) : ''
        const overallAvgNum = report.average != null
          ? Number(report.average)
          : (avgList.length ? (avgList.reduce((a, b) => a + b, 0) / avgList.length) : null)
        const overallGrade = (report.grade && report.grade !== '-' && report.grade !== '—')
          ? report.grade
          : (overallAvgNum != null ? gradePreview(overallAvgNum) : (student.grade || ''))

        return (
          <table className="rc-summary-strip">
            <tbody>
              <tr>
                <td className="strip-lbl">OVERALL IDENTIFIER</td>
                <td className="strip-val">{overallIdentSum}</td>
                <td className="strip-lbl">OVERALL ACHIEVEMENT</td>
                <td className="strip-val">{report.achievement || ''}</td>
                <td className="strip-lbl">GRADE</td>
                <td className="strip-val">{overallGrade}</td>
              </tr>
            </tbody>
          </table>
        )
      })()}

      {/* Comments & Signatures for A-Level */}
      {isALevel && (
        <div className="rc-comments-box">
          <div className="rc-comment-row">
            <b>Class Teacher's Remark:</b>
            <span>{report.teacher_comment || 'Satisfactory academic performance and steady class participation. Encouraged to aim higher.'}</span>
            <div style={{ marginTop: 6, display: 'flex', justifyContent: 'space-between', color: '#6b7280', fontSize: '9.5px' }}>
              <span>Signature: _______________________</span>
              <span>Date: _______________________</span>
            </div>
          </div>
          <div className="rc-comment-row">
            <b>Headteacher's Remark:</b>
            <span>{report.head_comment || 'A commendable term\'s effort. Continue to work hard in the coming term to excel.'}</span>
            <div style={{ marginTop: 6, display: 'flex', justifyContent: 'space-between', color: '#6b7280', fontSize: '9.5px' }}>
              <span>Signature: _______________________</span>
              <span>Date: _______________________</span>
            </div>
          </div>
        </div>
      )}

      {/* Grading Scale Footnote */}
      <div style={{ marginTop: 6 }}>
        {isALevel ? (
          <div>
            <div style={{ fontSize: '9.5px', fontWeight: 700, color: '#374151', textTransform: 'uppercase' }}>Official Grading Scale & Points:</div>
            <table className="rc-grading-scale">
              <thead>
                <tr>
                  {A_LEVEL_GRADING_SCALE.map((g) => <th key={g.grade}>{g.range}%</th>)}
                </tr>
              </thead>
              <tbody>
                <tr>
                  {A_LEVEL_GRADING_SCALE.map((g) => <td key={g.grade}><b>{g.grade}</b> ({g.points} Pts)</td>)}
                </tr>
                <tr>
                  {A_LEVEL_GRADING_SCALE.map((g) => <td key={g.grade} style={{ fontSize: '8.5px' }}>{g.remark}</td>)}
                </tr>
              </tbody>
            </table>
            <div style={{ fontSize: '8.5px', color: '#4b5563', marginTop: 3, fontStyle: 'italic' }}>
              Subsidiary Subjects (General Paper / Sub-Maths / ICT): Score &ge; 50 = Credit (1 Pt) | 40 – 49 = Pass | 0 – 39 = F (Fail)
            </div>
          </div>
        ) : (
          <div>
            <div className="rc-scale-title">GRADING SCALE</div>
            <table className="rc-grade-scale-table">
              <tbody>
                <tr>
                  {GRADING_SCALE.map((g) => <td key={g.grade}>{g.range}</td>)}
                </tr>
                <tr>
                  {GRADING_SCALE.map((g) => <td key={g.grade}><b>{g.grade}</b></td>)}
                </tr>
              </tbody>
            </table>

            <table className="rc-ident-scale-table">
              <thead>
                <tr>
                  <th style={{ width: '30%' }}>IDENTIFIER</th>
                  <th style={{ width: '35%' }}>SCORE RANGE</th>
                  <th style={{ width: '35%' }}>DESCRIPTION</th>
                </tr>
              </thead>
              <tbody>
                {IDENTIFIER_SCALE.map((sc) => (
                  <tr key={sc.ident}>
                    <td><b>{sc.ident}</b></td>
                    <td>{sc.range}</td>
                    <td><b>{sc.desc}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Comments & Signatures matching the reference image */}
            <div className="rc-comments-area">
              <div className="rc-comment-line">
                <span className="rc-comment-lead"><b>HEAD TEACHER'S COMMENT:</b></span>
                <span className="rc-comment-text">{report.head_comment || ''}</span>
                <span className="rc-comment-dots"></span>
                <span className="rc-comment-sign-lbl"><b>SIGN:</b></span>
                <span className="rc-comment-sign-dots"></span>
              </div>
              <div className="rc-comment-line">
                <span className="rc-comment-lead"><b>CLASS TEACHER'S COMMENT:</b></span>
                <span className="rc-comment-text">{report.teacher_comment || ''}</span>
                <span className="rc-comment-dots"></span>
                <span className="rc-comment-sign-lbl"><b>SIGN:</b></span>
                <span className="rc-comment-sign-dots"></span>
              </div>
            </div>
          </div>
        )}
      </div>
    </article>
  )
}

/* =====================================================================
   Mid-Term Report Card (A4) — columns: Subject | 20 (Mid-Term) | C1 | AVG | IDENT | DESCRIPTOR | TR INITIALS
   ===================================================================== */
export function MidTermReportCard({ student, school, className }) {
  const report = student.report || {}
  const isALevel = checkIsALevel(
    className,
    report.class_name,
    student.class_name,
    student.stream_label,
    student.stream_name,
    student.class_obj?.name,
    student.grade_level
  )
  if (isALevel) {
    return <ALevelReportCard student={student} school={school} className={className} isMidTerm={true} />
  }

  const subjects = report.subjects || []
  const logoSrc = '/school_logo.png'
  const studentPhoto = student.photo ? mediaUrl(student.photo) : null

  return (
    <article className="mt-report-page">
      {/* Top Header */}
      <div className="mt-header">
        <div className="mt-logo-col">
          <img src={logoSrc} alt="School Crest" className="mt-logo" onError={(e) => { e.target.style.display = 'none' }} />
        </div>
        <div className="mt-title-area">
          <h2 className="mt-school-name">{school?.name || 'SCHOOL MANAGEMENT SYSTEM'}</h2>
          <div className="mt-school-location">THE SCHOOL ADDRESS</div>
          <div className="mt-school-meta">
            <span>P.O.BOX KAMPALA UGANDA</span>
            <span className="mt-school-phone">TEL:The school contact</span>
          </div>
          <div className="mt-motto">**School Motto**</div>
          <div className="mt-term-title">
            <u>MID-TERM ASSESSMENT REPORT CARD {(report.term_name || 'TWO').toUpperCase()} — {report.year_name || '2026'}</u>
          </div>
        </div>
        <div className="mt-photo-col">
          {studentPhoto ? (
            <img src={studentPhoto} alt={student.name} className="mt-photo" />
          ) : (
            <div className="mt-photo-placeholder">STUDENT<br />PHOTO</div>
          )}
        </div>
      </div>

      {/* Student Bio */}
      <div className="mt-student-bio">
        <div><b>NAME:</b> {student.name?.toUpperCase()}</div>
        <div><b>CLASS:</b> {(report.class_name || student.stream_label || '').toUpperCase()}</div>
        <div><b>INDEX No:</b> {student.index_no}</div>
        <div><b>GENDER:</b> {student.gender === 'M' ? 'Male' : student.gender === 'F' ? 'Female' : '—'}</div>
        <div><b>TERM:</b> {report.term_name || 'Term 1'}</div>
      </div>

      {/* Performance Table */}
      <div className="mt-section-heading">PERFORMANCE RECORDS — MID-TERM</div>
      <table className="mt-table">
        <thead>
          <tr>
            <th style={{ width: '34%', textAlign: 'left' }}>SUBJECT</th>
            <th style={{ width: '14%' }}>20</th>
            <th style={{ width: '10%' }}>C1</th>
            <th style={{ width: '11%' }}>AVG</th>
            <th style={{ width: '9%' }}>IDENT</th>
            <th style={{ width: '12%' }}>DESCRIPTOR</th>
            <th style={{ width: '10%' }}>TR INITIALS</th>
          </tr>
        </thead>
        <tbody>
          {(() => {
            const identList = []
            const avgList = []
            const rows = subjects.length ? subjects.map((sub, i) => {
              const rawComps = sub.raw_components || {}
              const comps = sub.components || {}
              const allComps = { ...comps, ...rawComps }
              let midVal = sub.mid_score != null ? Number(sub.mid_score) : null
              let botVal = null

              for (const [k, v] of Object.entries(allComps)) {
                if (v == null || v === '') continue
                const num = Number(v)
                if (isNaN(num)) continue
                if (isMidTermKey(k)) {
                  if (midVal == null) midVal = num
                } else if (isBotKey(k)) {
                  if (botVal == null) botVal = num
                }
              }
              const col20 = midVal != null ? midVal : (sub.mid_score != null ? Number(sub.mid_score) : (botVal != null ? botVal : null))

              const c1Raw = sub.c1 != null ? Number(sub.c1) : (col20 != null ? (col20 / 20.0) * 3.0 : (comps['C1'] != null ? Number(comps['C1']) : null))
              const c1 = c1Raw != null ? Number(c1Raw.toFixed(1)) : null
              const avgRaw = c1 != null ? c1 : null
              const avg = avgRaw != null ? Number(avgRaw.toFixed(1)) : null
              const subIdInfo = getIdentifierInfo(avg != null ? avg : c1)
              if (subIdInfo.num != null) identList.push(subIdInfo.num)
              if (avg != null) avgList.push(avg)

              const initials = sub.teacher_initials || sub.initials || 'KM'

              return (
                <tr key={i}>
                  <td className="sub-name">{sub.subject}</td>
                  <td>{col20 != null ? col20 : ''}</td>
                  <td>{c1 != null ? c1 : ''}</td>
                  <td>{avg != null ? avg : ''}</td>
                  <td><b>{subIdInfo.ident !== '—' ? subIdInfo.ident : ''}</b></td>
                  <td style={{ fontSize: '9px', textAlign: 'center', fontWeight: 600 }}>{subIdInfo.desc !== '—' ? subIdInfo.desc : ''}</td>
                  <td>{initials}</td>
                </tr>
              )
            }) : (
              <tr><td colSpan={7} style={{ textAlign: 'center', padding: 12 }}>No Mid-Term assessment marks recorded for this term.</td></tr>
            )

            const overallAvgVal = avgList.length ? (avgList.reduce((a, b) => a + b, 0) / avgList.length).toFixed(1) : ''

            return (
              <>
                {rows}
                <tr className="mt-total-row">
                  <td style={{ fontWeight: 700, textAlign: 'left' }}>AVERAGE</td>
                  <td></td><td></td>
                  <td style={{ fontWeight: 700 }}>{overallAvgVal}</td>
                  <td></td><td></td><td></td>
                </tr>
              </>
            )
          })()}
        </tbody>
      </table>

      {/* Grading Scale */}
      <div style={{ marginTop: 6 }}>
        <div className="mt-scale-title">GRADING SCALE</div>
        <table className="mt-grade-scale-table">
          <tbody>
            <tr>
              {GRADING_SCALE.map((g) => <td key={g.grade}>{g.range}</td>)}
            </tr>
            <tr>
              {GRADING_SCALE.map((g) => <td key={g.grade}><b>{g.grade}</b></td>)}
            </tr>
          </tbody>
        </table>

        <table className="mt-ident-scale-table">
          <thead>
            <tr>
              <th style={{ width: '30%' }}>IDENTIFIER</th>
              <th style={{ width: '35%' }}>SCORE RANGE</th>
              <th style={{ width: '35%' }}>DESCRIPTION</th>
            </tr>
          </thead>
          <tbody>
            {IDENTIFIER_SCALE.map((sc) => (
              <tr key={sc.ident}>
                <td><b>{sc.ident}</b></td>
                <td>{sc.range}</td>
                <td><b>{sc.desc}</b></td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Comments & Signatures */}
        <div className="mt-comments-area">
          <div className="mt-comment-line">
            <span className="mt-comment-lead"><b>HEAD TEACHER'S COMMENT:</b></span>
            <span className="mt-comment-text">{report.head_comment || ''}</span>
            <span className="mt-comment-dots"></span>
            <span className="mt-comment-sign-lbl"><b>SIGN:</b></span>
            <span className="mt-comment-sign-dots"></span>
          </div>
          <div className="mt-comment-line">
            <span className="mt-comment-lead"><b>CLASS TEACHER'S COMMENT:</b></span>
            <span className="mt-comment-text">{report.teacher_comment || ''}</span>
            <span className="mt-comment-dots"></span>
            <span className="mt-comment-sign-lbl"><b>SIGN:</b></span>
            <span className="mt-comment-sign-dots"></span>
          </div>
        </div>
      </div>
    </article>
  )
}

export function AdminStudentReportsPage({ initialReportType = 'end_of_term', extraOverflowActions = [] }) {
  const { school } = useApp()
  const years = useFetch('/academics/years/')
  const terms = useFetch('/academics/terms/')
  const classes = useFetch('/academics/classes/')
  const streams = useFetch('/academics/streams/')

  const [yearId, setYearId] = useState('')
  const [termId, setTermId] = useState('')
  const [selectedClassId, setSelectedClassId] = useState('')
  const [selectedStreamId, setSelectedStreamId] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [genderFilter, setGenderFilter] = useState('')

  const [downloadingZip, setDownloadingZip] = useState(false)
  const [downloadingPdfId, setDownloadingPdfId] = useState(null)
  const [alertMsg, setAlertMsg] = useState({ kind: '', text: '' })
  const [printStudents, setPrintStudents] = useState(null)
  const [reportType, setReportType] = useState(initialReportType)

  useEffect(() => {
    setReportType(initialReportType)
  }, [initialReportType])

  // Initialize active year & term
  useEffect(() => {
    const termList = items(terms.data)
    if (termList.length && !termId) {
      const active = termList.find((t) => t.is_active) || termList[0]
      setTermId(String(active.id))
      setYearId(String(active.year))
    }
  }, [terms.data, termId])

  // Filter terms by selected year
  const availableTerms = useMemo(() => {
    const all = items(terms.data)
    return yearId ? all.filter((t) => String(t.year) === String(yearId)) : all
  }, [terms.data, yearId])

  // Sort classes: prioritize S1–S6
  const sortedClasses = useMemo(() => {
    const raw = items(classes.data)
    const priority = (name) => {
      const m = name.match(/^(?:s\.?|senior\s*)([1-6])/i)
      return m ? parseInt(m[1], 10) : 99
    }
    return [...raw].sort((a, b) => {
      const pa = priority(a.name)
      const pb = priority(b.name)
      if (pa !== pb) return pa - pb
      return a.name.localeCompare(b.name)
    })
  }, [classes.data])

  // Set default selected class (e.g. S1)
  useEffect(() => {
    if (sortedClasses.length && !selectedClassId) {
      setSelectedClassId(String(sortedClasses[0].id))
    }
  }, [sortedClasses, selectedClassId])

  const activeClass = sortedClasses.find((c) => String(c.id) === String(selectedClassId))
  const activeTerm = items(terms.data).find((t) => String(t.id) === String(termId))

  // Streams for the selected class
  const classStreams = useMemo(() => {
    if (!selectedClassId) return []
    return items(streams.data).filter((s) => String(s.school_class) === String(selectedClassId))
  }, [streams.data, selectedClassId])

  // Reset stream when class changes
  useEffect(() => {
    setSelectedStreamId('')
  }, [selectedClassId])

  // Fetch student roster and summaries
  const queryParams = useMemo(() => {
    if (!termId || (!selectedClassId && !selectedStreamId)) return null
    const p = { term: termId, detailed: '1' }
    if (selectedStreamId) {
      p.stream = selectedStreamId
    } else {
      p.school_class = selectedClassId
    }
    return p
  }, [termId, selectedClassId, selectedStreamId])

  const { data: studentList, loading, error, reload } = useFetch(queryParams ? '/results/class-summary/' : null, queryParams)

  // Filter students by local search & gender
  const filteredStudents = useMemo(() => {
    let list = Array.isArray(studentList) ? studentList : []
    if (genderFilter) {
      list = list.filter((s) => s.gender === genderFilter)
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      list = list.filter((s) => s.name.toLowerCase().includes(q) || s.index_no.toLowerCase().includes(q) || (s.candidate_no && s.candidate_no.toLowerCase().includes(q)))
    }
    return list
  }, [studentList, genderFilter, searchQuery])

  // Bulk ZIP Download
  const handleDownloadClassZip = async () => {
    if (!selectedClassId || !termId) return
    setDownloadingZip(true)
    setAlertMsg({ kind: '', text: '' })
    try {
      const className = activeClass?.name || `Class-${selectedClassId}`
      const termName = activeTerm?.name || `Term-${termId}`
      await downloadFile(`/reports/class-report-cards/${selectedClassId}/${termId}/`, `${className}-${termName}-Report-Cards.zip`)
      setAlertMsg({ kind: 'success', text: `Successfully generated and downloaded report cards ZIP for ${className}.` })
    } catch (e) {
      setAlertMsg({ kind: 'error', text: errorMessage(e, 'Failed to download class report cards ZIP.') })
    } finally {
      setDownloadingZip(false)
    }
  }

  // Single PDF Download
  const handleDownloadSinglePdf = async (student) => {
    if (!student?.id || !termId) return
    setDownloadingPdfId(student.id)
    try {
      await downloadFile(`/reports/report-card/${student.id}/${termId}/`, `Report-Card-${student.index_no}.pdf`)
      emitToast(`Downloaded report card for ${student.name}.`, 'success')
    } catch (e) {
      const msg = errorMessage(e, 'Failed to download report card PDF.')
      setAlertMsg({ kind: 'error', text: msg })
      emitToast(msg, 'error')
    } finally {
      setDownloadingPdfId(null)
    }
  }

  // Bulk Print Dialog
  const handlePrintAll = () => {
    if (!filteredStudents.length) {
      emitToast('No students to print.', 'warning')
      return
    }
    setPrintStudents(filteredStudents)
  }

  // Single Student Print Dialog
  const handlePrintSingle = (student) => {
    setPrintStudents([student])
  }

  const navigate = useNavigate()

  // Trigger window.print when printStudents modal is ready
  useEffect(() => {
    if (printStudents && printStudents.length > 0) {
      const timer = setTimeout(() => {
        window.print()
      }, 300)
      return () => clearTimeout(timer)
    }
  }, [printStudents])

  const reportOverflowItems = [
    ...(extraOverflowActions.length ? [...extraOverflowActions, { divider: true }] : []),
    { heading: 'Report Type' },
    {
      label: 'Final / End of Term report',
      icon: reportType === 'end_of_term' ? '✓' : '○',
      active: reportType === 'end_of_term',
      onClick: () => setReportType('end_of_term'),
    },
    {
      label: 'Mid-Term exam report',
      icon: reportType === 'mid_term' ? '✓' : '○',
      active: reportType === 'mid_term',
      onClick: () => setReportType('mid_term'),
    },
    { divider: true },
    { heading: 'Generate Reports' },
    {
      label: downloadingZip ? 'Preparing ZIP…' : `Download ${activeClass?.name || 'class'} ZIP`,
      icon: '⬇',
      disabled: downloadingZip || !filteredStudents.length,
      onClick: handleDownloadClassZip,
    },
    {
      label: `Print ${activeClass?.name || 'class'} report cards`,
      icon: '🖨',
      disabled: !filteredStudents.length,
      onClick: handlePrintAll,
    },
    { divider: true },
    ...(extraOverflowActions.length ? [] : [
      { label: 'All Students Directory', icon: '🎓', onClick: () => navigate('/admin/students') },
      { label: 'Manage Classes', icon: '🏫', onClick: () => navigate('/admin/classes') },
    ]),
    { label: 'Refresh list', icon: '↻', onClick: reload },
  ]
  const hasReportFilters = Boolean(selectedStreamId || genderFilter)
  const resetReportFilters = () => {
    setSelectedStreamId('')
    setGenderFilter('')
  }

  return (
    <div className="stack admin-reports-root">
      <MobileHeaderMenu
        title="Report Cards — Filters & Actions"
        filters={(
          <>
            <label className="field" style={{ marginBottom: 0 }}>
              <span>Class</span>
              <select className="input" value={selectedClassId} onChange={(e) => setSelectedClassId(String(e.target.value))}>
                {sortedClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>{cls.name} ({cls.student_count != null ? cls.student_count : 0})</option>
                ))}
              </select>
            </label>
            <label className="field" style={{ marginBottom: 0 }}>
              <span>Academic Year</span>
              <select
                className="input"
                value={yearId}
                onChange={(e) => {
                  setYearId(e.target.value)
                  const firstT = items(terms.data).find((t) => String(t.year) === e.target.value)
                  if (firstT) setTermId(String(firstT.id))
                }}
              >
                {items(years.data).map((y) => (
                  <option key={y.id} value={y.id}>{y.name} {y.is_active ? '(Active)' : ''}</option>
                ))}
              </select>
            </label>
            <label className="field" style={{ marginBottom: 0 }}>
              <span>Assessment Term</span>
              <select className="input" value={termId} onChange={(e) => setTermId(e.target.value)}>
                {availableTerms.map((t) => (
                  <option key={t.id} value={t.id}>{t.name} {t.is_active ? '(Active)' : ''}</option>
                ))}
              </select>
            </label>
            {classStreams.length > 0 && (
              <label className="field" style={{ marginBottom: 0 }}>
                <span>Stream</span>
                <select className="input" value={selectedStreamId} onChange={(e) => setSelectedStreamId(e.target.value)}>
                  <option value="">All Streams</option>
                  {classStreams.map((st) => <option key={st.id} value={st.id}>Stream {st.name}</option>)}
                </select>
              </label>
            )}
            <label className="field" style={{ marginBottom: 0 }}>
              <span>Gender</span>
              <select className="input" value={genderFilter} onChange={(e) => setGenderFilter(e.target.value)}>
                <option value="">All Genders</option>
                <option value="M">Male</option>
                <option value="F">Female</option>
              </select>
            </label>
          </>
        )}
        hasActiveFilters={hasReportFilters}
        onResetFilters={resetReportFilters}
        items={reportOverflowItems}
        ariaLabel="Report card filters and actions"
      />
      <div className="no-print stack">
        {/* Clean Page Header with Overflow Menu */}
        <div className="panel row spread" style={{ padding: '16px 20px' }}>
          <div>
            <h2 style={{ margin: 0 }}>Report Cards ({reportType === 'mid_term' ? 'Mid-Term' : 'Final / End of Term'})</h2>
            <p className="muted" style={{ margin: '4px 0 0' }}>
              {activeClass?.name || 'All Classes'} · {filteredStudents.length} student(s)
            </p>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <span className="badge info">{reportType === 'mid_term' ? 'Mid-Term Exam' : 'Final Exam'}</span>
            <div className="desktop-only-control">
              <OverflowMenu ariaLabel="Report generation and options" items={reportOverflowItems} />
            </div>
          </div>
        </div>

      {alertMsg.text && <Alert kind={alertMsg.kind}>{alertMsg.text}</Alert>}

      {/* Clean Single Filter Bar (desktop shows dropdowns; mobile shows search only) */}
      <div className="panel row wrap" style={{ gap: 10 }}>
        <div className="desktop-only-control">
          <select
            className="input"
            style={{ width: 'auto' }}
            value={selectedClassId}
            aria-label="Class"
            onChange={(e) => setSelectedClassId(String(e.target.value))}
          >
            {sortedClasses.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name} ({cls.student_count != null ? cls.student_count : 0})
              </option>
            ))}
          </select>

          <select
            className="input"
            style={{ width: 'auto' }}
            value={yearId}
            aria-label="Academic Year"
            onChange={(e) => {
              setYearId(e.target.value)
              const firstT = items(terms.data).find((t) => String(t.year) === e.target.value)
              if (firstT) setTermId(String(firstT.id))
            }}
          >
            {items(years.data).map((y) => (
              <option key={y.id} value={y.id}>{y.name} {y.is_active ? '(Active)' : ''}</option>
            ))}
          </select>

          <select
            className="input"
            style={{ width: 'auto' }}
            value={termId}
            aria-label="Assessment Term"
            onChange={(e) => setTermId(e.target.value)}
          >
            {availableTerms.map((t) => (
              <option key={t.id} value={t.id}>{t.name} {t.is_active ? '(Active)' : ''}</option>
            ))}
          </select>

          {classStreams.length > 0 && (
            <select
              className="input"
              style={{ width: 'auto' }}
              value={selectedStreamId}
              onChange={(e) => setSelectedStreamId(e.target.value)}
              aria-label="Filter by Stream"
            >
              <option value="">All Streams</option>
              {classStreams.map((st) => (
                <option key={st.id} value={st.id}>Stream {st.name}</option>
              ))}
            </select>
          )}

          <select
            className="input"
            style={{ width: 'auto' }}
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value)}
            aria-label="Filter by Gender"
          >
            <option value="">All Genders</option>
            <option value="M">Male</option>
            <option value="F">Female</option>
          </select>
        </div>

        <input
          className="input search"
          style={{ minWidth: 200, flex: 1 }}
          placeholder="Search student or index no..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Student List Table */}
      <section className="panel" style={{ padding: 0 }}>
        {loading ? (
          <div style={{ padding: 24 }}>
            <Skeleton rows={6} />
          </div>
        ) : error ? (
          <div style={{ padding: 24 }}>
            <ErrorState message={error} onRetry={reload} />
          </div>
        ) : !filteredStudents.length ? (
          <div style={{ padding: 32 }}>
            <Empty title={`No students found in ${activeClass?.name || 'this class'}`} />
          </div>
        ) : (
          <div className="table-wrap" style={{ border: 'none' }}>
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: 48 }}>Photo</th>
                  <th>Student Name</th>
                  <th>Index No.</th>
                  <th>Candidate No.</th>
                  <th>Stream</th>
                  <th>Gender</th>
                  <th>Subjects</th>
                  <th>Average %</th>
                  <th>Grade</th>
                  <th>Rank</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((s) => {
                  const photoSrc = s.photo ? mediaUrl(s.photo) : null
                  return (
                    <tr key={s.id}>
                      <td>
                        {photoSrc ? (
                          <img
                            src={photoSrc}
                            alt=""
                            style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover' }}
                          />
                        ) : (
                          <div
                            className="avatar"
                            style={{ width: 34, height: 34, fontSize: 12 }}
                          >
                            {s.name.charAt(0)}
                          </div>
                        )}
                      </td>
                      <td>
                        <Link to={`/admin/students/${s.id}`} style={{ fontWeight: 600 }}>
                          {s.name}
                        </Link>
                      </td>
                      <td><code>{s.index_no}</code></td>
                      <td>{s.candidate_no ? <code>{s.candidate_no}</code> : <span className="muted">—</span>}</td>
                      <td>{s.stream_label || '—'}</td>
                      <td>{s.gender === 'M' ? 'Male' : s.gender === 'F' ? 'Female' : '—'}</td>
                      <td>{s.subjects != null ? s.subjects : '—'}</td>
                      <td><b>{s.average != null ? `${s.average}%` : '—'}</b></td>
                      <td>
                        {s.grade ? (
                          <span className={`badge ${s.grade === 'A' || s.grade === 'B' ? 'success' : s.grade === 'E' ? 'danger' : 'info'}`}>
                            {s.grade}
                          </span>
                        ) : '—'}
                      </td>
                      <td>{s.position != null ? `#${s.position}` : '—'}</td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                          <button
                            className="btn sm"
                            disabled={downloadingPdfId === s.id}
                            onClick={() => handleDownloadSinglePdf(s)}
                            title="Download PDF report card"
                          >
                            {downloadingPdfId === s.id ? '…' : '⬇ PDF'}
                          </button>
                          <button
                            className="btn sm"
                            onClick={() => handlePrintSingle(s)}
                            title="Print this student's report card"
                          >
                            🖨 Print
                          </button>
                          <Link className="btn sm ghost" to={`/admin/students/${s.id}`}>
                            Profile
                          </Link>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      </div>

      {/* Printable Report Cards Modal / View */}
      {printStudents && printStudents.length > 0 && (
        <div className="report-card-modal-backdrop">
          <div className="report-card-toolbar no-print">
            <button className="btn primary" onClick={() => window.print()}>
              🖨 Print ({printStudents.length} {printStudents.length === 1 ? 'Report Card' : 'Report Cards'})
            </button>
            <button className="btn" onClick={() => setPrintStudents(null)}>
              ✕ Close Preview
            </button>
            <span className="muted" style={{ fontSize: 13, marginLeft: 'auto' }}>
              Connected printer ready. Press Print to trigger the browser's normal print dialog.
            </span>
          </div>

          <div className="report-card-print-container">
            {printStudents.map((st) => (
              <div
                key={st.id}
                className="report-card-page-wrapper"
              >
                {reportType === 'mid_term' ? (
                  <MidTermReportCard student={st} school={school} className={activeClass?.name} />
                ) : (
                  <SingleReportCard student={st} school={school} className={activeClass?.name} />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

