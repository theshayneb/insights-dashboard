// Goals: how far a set of notes has come toward a target over a date range,
// either as a whole (e.g. 3,650,000 steps in 2027) or per week / month (e.g.
// exercise 3 times a week). No Obsidian imports, so it is unit-testable.

import type { JournalEntry, Source } from './journal'
import { valuesOf } from './journal'

export type GoalAggregate = 'total' | 'average' | 'count' | 'distinct'
export type GoalPeriod = 'whole' | 'week' | 'month'
export type GoalShow = 'line' | 'bar' | 'numbers' | 'chart'

export interface Goal {
  id: string
  name: string
  source: Source
  aggregate: GoalAggregate
  property: string                           // total/average: the number property ("Steps"); distinct: the property whose values are counted ("Linked #book")
  where: { dim: string; value: string }[]    // only notes where the property includes the value
  target: number                             // for the whole range, or per week / month
  period: GoalPeriod
  start: string                              // YYYY-MM-DD
  end: string                                // YYYY-MM-DD, inclusive
}

export type GoalStatus = 'ahead' | 'close' | 'behind'

/** A week or month of a periodic goal. */
export interface GoalBucket {
  start: Date
  end: Date
  value: number
  done: boolean     // over (before today)
  current: boolean  // today is in it
  met: boolean
}

export interface GoalProgress {
  value: number          // total, average or count so far
  fraction: number       // whole: value / target; periodic: share of finished periods met
  elapsed: number        // 0..1, how far through the date range today is
  status: GoalStatus
  notes: number          // notes that counted
  pace: number | null    // whole: what's needed per day (total/count) or per note (average) to finish
  series: { date: Date; value: number }[]  // whole: running total / count / average by note date
  buckets: GoalBucket[]  // periodic: the full weeks / months in the range
  hit: number            // periodic: finished periods that met the target
  finished: number       // periodic: finished periods
  current: GoalBucket | null
}

const DAY = 86_400_000

export function parseDay(text: string): Date | null {
  const m = text.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return d.getMonth() === Number(m[2]) - 1 ? d : null
}

function midnight(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
}

function daysBetween(a: Date, b: Date): number {
  return Math.round((midnight(b).getTime() - midnight(a).getTime()) / DAY)
}

/** A note's number for the property: its numeric values added up (a list of numbers counts as their sum). */
export function noteNumber(entry: JournalEntry, propertyId: string): number | null {
  const nums = valuesOf(entry, propertyId).map(v => Number(v.label.replace(/[\s_]/g, ''))).filter(n => Number.isFinite(n))
  return nums.length ? nums.reduce((a, b) => a + b, 0) : null
}

/**
 * Each different value of a property (e.g. each book linked from journal
 * entries), dated by the last note up to `today` that has it: with one book at
 * a time, the day it was finished. Oldest first.
 */
export function lastAppearances(entries: JournalEntry[], propertyId: string, today: Date): { key: string; label: string; date: Date }[] {
  const last = new Map<string, { key: string; label: string; date: Date }>()
  for (const e of entries) {
    if (e.date > today) continue
    for (const v of valuesOf(e, propertyId)) {
      const seen = last.get(v.key)
      if (!seen || e.date > seen.date) last.set(v.key, { key: v.key, label: v.label, date: e.date })
    }
  }
  return [...last.values()].sort((a, b) => a.date.getTime() - b.date.getTime())
}

/** Weeks (Sunday–Saturday) or calendar months entirely inside [start, end]; partial ones at the ends are skipped. */
export function fullPeriods(start: Date, end: Date, period: 'week' | 'month'): { start: Date; end: Date }[] {
  const out: { start: Date; end: Date }[] = []
  if (period === 'week') {
    let s = addDays(start, (7 - start.getDay()) % 7)  // the first Sunday on or after start
    while (addDays(s, 6) <= end) {
      out.push({ start: s, end: addDays(s, 6) })
      s = addDays(s, 7)
    }
  } else {
    let s = start.getDate() === 1 ? start : new Date(start.getFullYear(), start.getMonth() + 1, 1)
    while (new Date(s.getFullYear(), s.getMonth() + 1, 0) <= end) {
      out.push({ start: s, end: new Date(s.getFullYear(), s.getMonth() + 1, 0) })
      s = new Date(s.getFullYear(), s.getMonth() + 1, 1)
    }
  }
  return out
}

/**
 * Progress of a goal from its notes (already narrowed to its source and "where"
 * conditions). `propertyId` is the resolved number property (unused for count).
 */
export function goalProgress(goal: Goal, entries: JournalEntry[], propertyId: string, today: Date): GoalProgress {
  const start = parseDay(goal.start) ?? midnight(today)
  const end = parseDay(goal.end) ?? start
  const day = midnight(today)
  const inRange = entries.filter(e => e.date >= start && e.date <= end && e.date <= day)
    .sort((a, b) => a.date.getTime() - b.date.getTime())
  // The notes that count, with their number (count goals: 1 each); distinct goals: one per value
  const counted = goal.aggregate === 'distinct'
    ? lastAppearances(entries, propertyId, day).filter(x => x.date >= start && x.date <= end).map(x => ({ date: x.date, n: 1 }))
    : inRange
      .map(e => ({ date: e.date, n: goal.aggregate === 'count' ? 1 : noteNumber(e, propertyId) }))
      .filter((x): x is { date: Date; n: number } => x.n !== null)

  const totalDays = Math.max(1, daysBetween(start, end) + 1)
  const elapsed = Math.min(1, Math.max(0, (daysBetween(start, day) + 1) / totalDays))
  const sum = counted.reduce((a, x) => a + x.n, 0)
  const value = goal.aggregate === 'average' ? (counted.length ? sum / counted.length : 0) : sum
  const target = goal.target > 0 ? goal.target : 1
  const base: GoalProgress = {
    value, fraction: 0, elapsed, status: 'behind', notes: counted.length, pace: null,
    series: [], buckets: [], hit: 0, finished: 0, current: null,
  }

  if (goal.period === 'whole') {
    const fraction = value / target
    // Totals and counts are judged against how far through the range we are; averages against the target itself
    const ratio = goal.aggregate === 'average' ? fraction : (elapsed > 0 ? fraction / elapsed : 1)
    const status: GoalStatus = ratio >= 1 ? 'ahead' : ratio >= (goal.aggregate === 'average' ? 0.9 : 0.8) ? 'close' : 'behind'
    const daysLeft = Math.max(0, daysBetween(day, end))
    let pace: number | null = null
    if (daysLeft > 0 && day >= start) {
      if (goal.aggregate === 'average') {
        // Assume notes keep coming at the rate so far
        const elapsedDays = Math.max(1, daysBetween(start, day) + 1)
        const moreNotes = (counted.length / elapsedDays) * daysLeft
        pace = moreNotes > 0 ? (target * (counted.length + moreNotes) - sum) / moreNotes : null
      } else {
        pace = Math.max(0, target - sum) / daysLeft
      }
    }
    let running = 0
    const series = counted.map((x, i) => {
      running += x.n
      return { date: x.date, value: goal.aggregate === 'average' ? running / (i + 1) : running }
    })
    return { ...base, fraction, status, pace, series }
  }

  const buckets: GoalBucket[] = fullPeriods(start, end, goal.period).map(p => {
    const inside = counted.filter(x => x.date >= p.start && x.date <= p.end)
    const s = inside.reduce((a, x) => a + x.n, 0)
    const v = goal.aggregate === 'average' ? (inside.length ? s / inside.length : 0) : s
    return { ...p, value: v, done: p.end < day, current: p.start <= day && day <= p.end, met: v >= target }
  })
  const finished = buckets.filter(b => b.done)
  const hit = finished.filter(b => b.met).length
  const fraction = finished.length ? hit / finished.length : 0
  const status: GoalStatus = !finished.length || fraction >= 0.7 ? 'ahead' : fraction >= 0.5 ? 'close' : 'behind'
  return { ...base, fraction, status, buckets, hit, finished: finished.length, current: buckets.find(b => b.current) ?? null }
}

/** A new goal: a whole calendar year from this year, counting notes, until it's edited. */
export function newGoal(source: Source, year = new Date().getFullYear()): Goal {
  return {
    id: `g${Date.now().toString(36)}`,
    name: '',
    source,
    aggregate: 'count',
    property: '',
    where: [],
    target: 0,
    period: 'whole',
    start: `${year}-01-01`,
    end: `${year}-12-31`,
  }
}

/** A saved goal, with anything missing filled in. */
export function readGoal(raw: Record<string, unknown>): Goal {
  const g = { ...newGoal({ kind: 'tag', value: 'journal_entry' }), ...raw } as Goal
  if (!['total', 'average', 'count', 'distinct'].includes(g.aggregate)) g.aggregate = 'count'
  if (!['whole', 'week', 'month'].includes(g.period)) g.period = 'whole'
  if (!Array.isArray(g.where)) g.where = []
  g.target = Number(g.target) || 0
  return g
}

// ─── The `insights-goal` block ────────────────────────────────────────────────

export interface GoalEmbed {
  goal: string      // name (any case) or id
  show: GoalShow
  errors: string[]
}

const SHOWS: GoalShow[] = ['line', 'bar', 'numbers', 'chart']

/**
 *   goal: Steps 2027
 *   show: chart            (line, bar, numbers or chart; bar if left out)
 */
export function parseGoalEmbed(text: string): GoalEmbed {
  const spec: GoalEmbed = { goal: '', show: 'bar', errors: [] }
  for (const line of text.split('\n')) {
    const m = line.match(/^\s*([A-Za-z]+)\s*:\s*(.*?)\s*$/)
    if (!m) {
      if (line.trim()) spec.errors.push(`Not understood: "${line.trim()}"`)
      continue
    }
    const key = m[1].toLowerCase()
    if (key === 'goal') spec.goal = m[2]
    else if (key === 'show') {
      const show = m[2].toLowerCase() as GoalShow
      if (SHOWS.includes(show)) spec.show = show
      else spec.errors.push(`"show" is one of: ${SHOWS.join(', ')}`)
    } else spec.errors.push(`Unknown option "${m[1]}"`)
  }
  if (!spec.goal) spec.errors.push('Say which goal, e.g. "goal: Steps 2027"')
  return spec
}

export function writeGoalEmbed(goal: Goal, show: GoalShow): string {
  return `goal: ${goal.name}\nshow: ${show}`
}

export function findGoal(goals: Goal[], nameOrId: string): Goal | undefined {
  const want = nameOrId.trim().toLowerCase()
  return goals.find(g => g.name.trim().toLowerCase() === want) ?? goals.find(g => g.id === nameOrId.trim())
}
