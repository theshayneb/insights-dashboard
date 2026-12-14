import { describe, it, expect } from 'vitest'
import { Goal, findGoal, lastAppearances, fullPeriods, goalProgress, noteNumber, parseDay, parseGoalEmbed, readGoal, writeGoalEmbed } from '../src/goals'
import { JournalEntry, applyFilters, buildEntry } from '../src/journal'

function entry(date: string, fm: Record<string, unknown>): JournalEntry {
  return buildEntry({ path: `${date}.md`, basename: date, ctime: 0 }, { date, ...fm }, 'date')
}

const goal = (g: Partial<Goal>): Goal => ({
  id: 'g', name: 'G', source: { kind: 'tag', value: 'journal_entry' }, aggregate: 'total', property: 'Steps',
  where: [], target: 100, period: 'whole', start: '2027-01-01', end: '2027-12-31', ...g,
})

describe('dates', () => {
  it('reads YYYY-MM-DD and rejects impossible days', () => {
    expect(parseDay('2027-02-28')).toEqual(new Date(2027, 1, 28))
    expect(parseDay('2027-02-30')).toBeNull()
    expect(parseDay('12/31/2027')).toBeNull()
  })

  it('keeps only full weeks (Sunday–Saturday) and full months', () => {
    // 2027-01-01 is a Friday: the first full week is Sunday 3 to Saturday 9 January
    const weeks = fullPeriods(new Date(2027, 0, 1), new Date(2027, 11, 31), 'week')
    expect(weeks[0]).toEqual({ start: new Date(2027, 0, 3), end: new Date(2027, 0, 9) })
    expect(weeks).toHaveLength(51)
    expect(weeks[50].end).toEqual(new Date(2027, 11, 25))  // Sun 26 – Fri 31 Dec is a partial week
    const months = fullPeriods(new Date(2027, 0, 15), new Date(2027, 3, 30), 'month')
    expect(months.map(m => m.start.getMonth())).toEqual([1, 2, 3])
  })
})

describe('whole-range goals', () => {
  const steps = [
    entry('2027-01-01', { Steps: 10000 }),
    entry('2027-01-02', { Steps: 8000 }),
    entry('2027-01-03', { Steps: 'lots' }),       // not a number: doesn't count
    entry('2026-12-31', { Steps: 99999 }),         // before the goal
  ]

  it('adds up a total, with how far through the range we are and the pace needed', () => {
    const p = goalProgress(goal({ target: 3650000 }), steps, 'steps', new Date(2027, 0, 3))
    expect(p.value).toBe(18000)
    expect(p.notes).toBe(2)
    expect(p.elapsed).toBeCloseTo(3 / 365)
    expect(p.fraction).toBeCloseTo(18000 / 3650000)
    expect(p.pace).toBeCloseTo((3650000 - 18000) / 362)
    expect(p.series.map(s => s.value)).toEqual([10000, 18000])
    expect(p.status).toBe('behind')  // 0.5% done, 0.8% through
  })

  it('is ahead when the total is ahead of the calendar', () => {
    expect(goalProgress(goal({ target: 365000 }), steps, 'steps', new Date(2027, 0, 3)).status).toBe('ahead')
  })

  it('averages, judged against the target itself', () => {
    const sleep = [entry('2027-01-01', { Sleep: 7 }), entry('2027-01-02', { Sleep: 7.5 }), entry('2027-01-03', { Sleep: 7 })]
    const p = goalProgress(goal({ aggregate: 'average', property: 'Sleep', target: 7.5 }), sleep, 'sleep', new Date(2027, 0, 3))
    expect(p.value).toBeCloseTo(21.5 / 3)
    expect(p.fraction).toBeCloseTo(21.5 / 3 / 7.5)
    expect(p.status).toBe('close')  // 95.6% of the target
    expect(p.series.map(s => s.value)).toEqual([7, 7.25, 21.5 / 3])
  })

  it('counts notes, ignoring ones after today', () => {
    const notes = [entry('2027-01-01', {}), entry('2027-01-02', {}), entry('2027-06-01', {})]
    const p = goalProgress(goal({ aggregate: 'count', target: 300 }), notes, '', new Date(2027, 0, 2))
    expect(p.value).toBe(2)
  })

  it('adds up a list of numbers in one note', () => {
    expect(noteNumber(entry('2027-01-01', { Steps: [3000, 4000] }), 'steps')).toBe(7000)
    expect(noteNumber(entry('2027-01-01', {}), 'steps')).toBeNull()
  })
})

describe('weekly goals (movement 3× per week)', () => {
  // Week of 3–9 Jan: 3 workouts; 10–16 Jan: 2; 17–23 Jan (current): 1 so far. 1–2 Jan is a partial week.
  const days: [string, string[]][] = [
    ['2027-01-01', ['exercise']], ['2027-01-02', ['exercise']],
    ['2027-01-04', ['exercise', 'reading']], ['2027-01-06', ['exercise']], ['2027-01-09', ['exercise']], ['2027-01-10', ['reading']],
    ['2027-01-12', ['exercise']], ['2027-01-15', ['exercise']],
    ['2027-01-19', ['exercise']],
  ]
  const notes = days.map(([d, a]) => entry(d, { Activities: a }))
  const movement = goal({ aggregate: 'count', target: 3, period: 'week', where: [{ dim: 'Activities', value: 'exercise' }] })
  const withExercise = applyFilters(notes, [{ dim: 'activities', value: 'exercise', label: 'exercise' }])

  it('counts each week, skipping the partial first week', () => {
    const p = goalProgress(movement, withExercise, '', new Date(2027, 0, 20))
    expect(p.buckets[0].value).toBe(3)
    expect(p.buckets[1].value).toBe(2)
    expect(p.finished).toBe(2)
    expect(p.hit).toBe(1)
    expect(p.fraction).toBe(0.5)
    expect(p.current).toMatchObject({ value: 1, current: true, done: false, met: false })
    expect(p.value).toBe(8)  // all workouts in the range, including the partial week
    expect(p.status).toBe('close')
  })

  it('treats months the same way', () => {
    const p = goalProgress({ ...movement, period: 'month', target: 8 }, withExercise, '', new Date(2027, 1, 2))
    expect(p.buckets[0]).toMatchObject({ value: 8, done: true, met: true })
    expect(p.hit).toBe(1)
  })
})

describe('the insights-goal block', () => {
  const steps = goal({ id: 'g1', name: 'Steps 2027' })
  it('round-trips what Copy as embed writes', () => {
    const text = writeGoalEmbed(steps, 'chart')
    expect(text).toBe('goal: Steps 2027\nshow: chart')
    expect(parseGoalEmbed(text)).toEqual({ goal: 'Steps 2027', show: 'chart', errors: [] })
  })

  it('defaults to a bar and explains mistakes', () => {
    expect(parseGoalEmbed('goal: Steps 2027').show).toBe('bar')
    expect(parseGoalEmbed('goal: Steps 2027\nshow: line').show).toBe('line')
    expect(parseGoalEmbed('show: pie\ncolor: red').errors).toEqual([
      '"show" is one of: line, bar, numbers, chart', 'Unknown option "color"', 'Say which goal, e.g. "goal: Steps 2027"',
    ])
  })

  it('finds goals by name in any case, or by id', () => {
    expect(findGoal([steps], 'steps 2027')).toBe(steps)
    expect(findGoal([steps], 'g1')).toBe(steps)
    expect(findGoal([steps], 'Sleep')).toBeUndefined()
  })

  it('fills in saved goals', () => {
    const g = readGoal({ id: 'x', name: 'Books', aggregate: 'nonsense', target: '12' })
    expect(g).toMatchObject({ id: 'x', name: 'Books', aggregate: 'count', period: 'whole', target: 12, where: [] })
  })
})

describe('a goal counting exercise or yoga (like containsAny)', () => {
  it('counts each note with either once', () => {
    const notes = [
      entry('2026-01-05', { Activities: ['👟 exercise', '☮️ yoga'] }),  // both: still one note
      entry('2026-01-06', { Activities: ['☮️ yoga'] }),
      entry('2026-01-07', { Activities: ['👟 exercise'] }),
      entry('2026-01-08', { Activities: ['reading'] }),
    ]
    const matching = applyFilters(notes, [{ dim: 'activities', value: '👟 exercise', label: '', anyOf: ['👟 exercise', '☮️ yoga'] }])
    const g = goal({ aggregate: 'count', target: 156, start: '2026-01-01', end: '2026-12-31', where: [{ dim: 'Activities', value: '👟 exercise, ☮️ yoga' }] })
    expect(goalProgress(g, matching, '', new Date(2026, 0, 10)).value).toBe(3)
  })
})

describe('a book a month, from journal entries (count of different values)', () => {
  // One book at a time; a book counts once, in the month of the last entry that mentions it
  const notes = [
    entry('2026-12-28', { Reading: '[[Dune]]' }),           // Dune started in 2026...
    entry('2027-01-03', { Reading: '[[Dune]]' }),           // ...and finished in January 2027
    entry('2027-01-10', { Reading: '[[Emma]]' }),
    entry('2027-01-31', { Reading: '[[Emma]]' }),
    entry('2027-02-02', { Reading: '[[Emma]]' }),           // Emma runs into February: a February book
    entry('2027-02-20', { Reading: ['[[Ulysses]]'] }),
    entry('2027-03-05', { Reading: '[[Ulysses]]' }),        // still reading on "today"
    entry('2027-04-01', { Reading: '[[Future]]' }),         // after today: ignored
  ]
  const books = goal({ aggregate: 'distinct', property: 'Reading', target: 1, period: 'month', start: '2027-01-01', end: '2027-12-31' })
  const today = new Date(2027, 2, 10)

  it('dates each book by the last entry that mentions it', () => {
    expect(lastAppearances(notes, 'reading', today).map(b => [b.label, b.date.getMonth()])).toEqual([
      ['Dune', 0], ['Emma', 1], ['Ulysses', 2],
    ])
  })

  it('counts a book in the month it was finished', () => {
    const p = goalProgress(books, notes, 'reading', today)
    expect(p.buckets.slice(0, 3).map(b => b.value)).toEqual([1, 1, 1])
    expect(p.finished).toBe(2)
    expect(p.hit).toBe(2)
    expect(p.current).toMatchObject({ value: 1, met: true })  // Ulysses, for now
    expect(p.value).toBe(3)
  })

  it('counts different books over the whole year', () => {
    const p = goalProgress({ ...books, period: 'whole', target: 12 }, notes, 'reading', today)
    expect(p.value).toBe(3)
    expect(p.series.map(s => s.value)).toEqual([1, 2, 3])
  })
})
