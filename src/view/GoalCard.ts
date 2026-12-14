import { App } from 'obsidian'
import type { InsightsSettings } from '../settings'
import { Goal, GoalProgress, GoalShow, goalProgress, parseDay } from '../goals'
import { sourceLabel } from '../journal'
import { buildModel } from './cards'

const STATUS_COLOR = { ahead: '#2EAD6B', close: '#F0901E', behind: '#F08A8A' } as const
const SVG = 'http://www.w3.org/2000/svg'

/** Up to 1 decimal, with thousands separators: 7,060 · 7.2 · 0.86 → 0.9 */
export function formatNumber(n: number): string {
  const digits = Math.abs(n) < 1 ? 2 : Math.abs(n) < 100 ? 1 : 0
  return n.toLocaleString(undefined, { maximumFractionDigits: digits })
}

function shortNumber(n: number): string {
  if (Math.abs(n) >= 1e6) return `${(n / 1e6).toFixed(2).replace(/\.?0+$/, '')}M`
  if (Math.abs(n) >= 1e4) return `${(n / 1e3).toFixed(1).replace(/\.0$/, '')}k`
  return formatNumber(n)
}

/** A goal worked out from its notes, or why it can't be. */
export function computeGoal(app: App, settings: InsightsSettings, goal: Goal, today = new Date()): { progress: GoalProgress } | { problems: string[] } {
  const problems: string[] = []
  if (!goal.name.trim()) problems.push('This goal has no name yet')
  if (!(goal.target > 0)) problems.push('Set a target above 0')
  const start = parseDay(goal.start), end = parseDay(goal.end)
  if (!start || !end) problems.push('Dates are written as YYYY-MM-DD')
  else if (end < start) problems.push('The end date is before the start date')
  if (goal.aggregate !== 'count' && !goal.property.trim()) {
    problems.push(`Say which property to ${goal.aggregate === 'total' ? 'add up' : goal.aggregate === 'average' ? 'average' : 'count the values of'}`)
  }
  if (problems.length) return { problems }

  const m = buildModel(app, {
    source: goal.source,
    dateProperty: settings.dateProperty,
    ignoredProperties: settings.ignoredProperties,
    tracked: goal.aggregate === 'count' ? '' : goal.property,
    compare: [],
    filters: goal.where.map(w => ({ dim: w.dim, value: w.value, label: w.value })),
    range: 'all',
    valueColors: {},
    byName: true,
  })
  if (m.all.length === 0) return { problems: [`No notes found for ${sourceLabel(goal.source)}`] }
  if (m.unresolved.length) return { problems: m.unresolved.map(n => `Nothing called "${n}" in ${sourceLabel(goal.source)}`) }
  return { progress: goalProgress(goal, m.entries, m.tracked, today) }
}

/** "year" when the goal is one calendar year, so the status reads "(55% through year)". */
function rangeWord(goal: Goal): string {
  const s = parseDay(goal.start), e = parseDay(goal.end)
  const year = s && e && s.getFullYear() === e.getFullYear() && s.getMonth() === 0 && s.getDate() === 1
    && e.getMonth() === 11 && e.getDate() === 31
  return year ? ' year' : ''
}

/** The headline: "68.2% (55% through year)" or "14 of 28 weeks (50% of weeks so far · this week 2 of 3)". */
export function renderHeadline(parent: HTMLElement, goal: Goal, p: GoalProgress, compact = false) {
  const el = parent.createDiv(compact ? 'ins-goal-pct is-compact' : 'ins-goal-pct')
  if (goal.period === 'whole') {
    el.appendText(`${(p.fraction * 100).toFixed(1)}% `)
    el.createSpan({ text: `(${Math.round(p.elapsed * 100)}% through${rangeWord(goal)})`, cls: 'ins-goal-through' })
    return
  }
  const unit = goal.period === 'week' ? 'week' : 'month'
  el.appendText(p.finished ? `${p.hit} of ${p.finished} ${unit}s ` : `No full ${unit}s yet `)
  const bits: string[] = []
  if (p.finished) bits.push(`${Math.round(p.fraction * 100)}% of ${unit}s so far`)
  if (p.current) bits.push(`this ${unit} ${formatNumber(p.current.value)} of ${formatNumber(goal.target)}`)
  if (bits.length) el.createSpan({ text: `(${bits.join(' · ')})`, cls: 'ins-goal-through' })
}

export function renderBar(parent: HTMLElement, goal: Goal, p: GoalProgress) {
  const bar = parent.createDiv('ins-goal-bar')
  const fill = bar.createDiv('ins-goal-fill')
  fill.setCssProps({ width: `${Math.min(100, p.fraction * 100)}%`, 'background-color': STATUS_COLOR[p.status] })
  // Where the calendar is (whole-range goals)
  if (goal.period === 'whole') {
    bar.createDiv('ins-goal-mark').setCssProps({ left: `${p.elapsed * 100}%` })
  }
}

function renderNumbers(parent: HTMLElement, goal: Goal, p: GoalProgress) {
  const row = parent.createDiv('ins-goal-nums')
  const left = row.createSpan()
  const right = row.createSpan()
  const bold = (el: HTMLElement, text: string) => el.createEl('b', { text })
  const unit = goal.period === 'week' ? 'week' : 'month'

  if (goal.period === 'whole') {
    if (goal.aggregate === 'average') {
      bold(left, formatNumber(p.value)); left.appendText(` average · target ${formatNumber(goal.target)}`)
      if (p.pace !== null) { right.appendText('needs ≈ '); bold(right, formatNumber(p.pace)); right.appendText(' from now') }
    } else {
      bold(left, formatNumber(p.value)); left.appendText(` of ${formatNumber(goal.target)}${goal.aggregate === 'count' ? ' notes' : ''}`)
      if (p.value >= goal.target) right.appendText('Reached')
      else if (p.pace !== null) { right.appendText('≈ '); bold(right, formatNumber(p.pace)); right.appendText('/day to finish') }
    }
    return
  }

  const finished = p.buckets.filter(b => b.done)
  const perPeriod = finished.length ? finished.reduce((a, b) => a + b.value, 0) / finished.length : 0
  if (goal.aggregate === 'average') {
    bold(left, formatNumber(p.value)); left.appendText(' average overall')
  } else {
    bold(left, formatNumber(p.value)); left.appendText(goal.aggregate === 'count' ? ' times so far' : ' so far')
    if (finished.length) { left.appendText(' · '); bold(left, formatNumber(perPeriod)); left.appendText(` a ${unit} on average`) }
  }
  if (p.current) {
    if (p.current.met) right.appendText(`Done this ${unit}`)
    else if (goal.aggregate === 'average') right.appendText(`this ${unit} ${formatNumber(p.current.value)}`)
    else { bold(right, `${formatNumber(goal.target - p.current.value)} more`); right.appendText(` this ${unit}`) }
  }
}

function svg<K extends keyof SVGElementTagNameMap>(parent: Element, tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG, tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v))
  parent.appendChild(el)
  return el
}

/** Whole-range goals: the running total (or average) against the target, with a mark at today. */
function renderLineChart(parent: HTMLElement, goal: Goal, p: GoalProgress) {
  const start = parseDay(goal.start)!, end = parseDay(goal.end)!
  const W = 520, H = 170, PX = 28
  const span = Math.max(1, end.getTime() - start.getTime())
  const top = Math.max(goal.target, ...p.series.map(s => s.value)) * 1.05
  const x = (d: Date) => PX + (W - 2 * PX) * Math.min(1, Math.max(0, (d.getTime() - start.getTime()) / span))
  const y = (v: number) => H - 22 - (H - 40) * (v / top)
  const root = svg(parent, 'svg', { viewBox: `0 0 ${W} ${H}`, class: 'ins-goal-chart' })

  svg(root, 'line', { x1: x(start), y1: y(goal.target), x2: x(end), y2: y(goal.target), class: 'ins-goal-target' })
  svg(root, 'text', { x: x(start), y: y(goal.target) - 5, class: 'ins-goal-tick', 'text-anchor': 'start' }).textContent = shortNumber(goal.target)
  // Totals and counts: the even pace from 0 to the target
  if (goal.aggregate !== 'average') {
    svg(root, 'line', { x1: x(start), y1: y(0), x2: x(end), y2: y(goal.target), class: 'ins-goal-pace' })
  }
  if (p.series.length) {
    const pts = p.series.map(s => `${x(s.date).toFixed(1)},${y(s.value).toFixed(1)}`)
    const first = goal.aggregate === 'average' ? pts : [`${x(start).toFixed(1)},${y(0).toFixed(1)}`, ...pts]
    svg(root, 'path', { d: `M${first.join(' L')} L${x(p.series[p.series.length - 1].date).toFixed(1)},${y(0)} L${first[0].split(',')[0]},${y(0)} Z`, class: 'ins-goal-area' })
    svg(root, 'path', { d: `M${first.join(' L')}`, class: 'ins-goal-line' })
    const last = p.series[p.series.length - 1]
    svg(root, 'circle', { cx: x(last.date), cy: y(last.value), r: 4, class: 'ins-goal-dot' })
    svg(root, 'text', { x: x(last.date) + 8, y: y(last.value) + 4, class: 'ins-goal-label' }).textContent = shortNumber(last.value)
  }
  const today = new Date()
  if (today >= start && today <= end) svg(root, 'line', { x1: x(today), y1: y(0), x2: x(today), y2: y(top / 1.05), class: 'ins-goal-today' })
  // Month initials along the bottom (or start / end for short ranges)
  const months = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() + 1
  if (months >= 3 && months <= 24) {
    for (let i = 0; i < months; i++) {
      const mid = new Date(start.getFullYear(), start.getMonth() + i, 15)
      if (mid > end) break
      svg(root, 'text', { x: x(mid), y: H - 6, class: 'ins-goal-tick' }).textContent =
        mid.toLocaleDateString(undefined, { month: months > 12 ? 'narrow' : 'short' }).slice(0, months > 12 ? 1 : 3)
    }
  }
}

/** Weekly / monthly goals: one column per period, green when met, with the target as a dashed line. */
function renderColumns(parent: HTMLElement, goal: Goal, p: GoalProgress) {
  const top = Math.max(goal.target * 1.6, ...p.buckets.map(b => b.value), 1)
  const wrap = parent.createDiv('ins-goal-cols')
  wrap.createDiv('ins-goal-cols-target').setCssProps({ bottom: `${(goal.target / top) * 100}%` })
  for (const b of p.buckets) {
    const col = wrap.createDiv('ins-goal-col')
    const future = !b.done && !b.current
    col.addClass(future ? 'is-future' : b.met ? 'is-met' : 'is-missed')
    if (b.current) col.addClass('is-current')
    col.setCssProps({ height: future ? '6%' : `${Math.max(3, (b.value / top) * 100)}%` })
    const label = b.start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    col.setAttribute('aria-label', future ? label : `${label}: ${formatNumber(b.value)}`)
  }
  if (p.buckets.length) {
    const axis = parent.createDiv('ins-goal-axis')
    const n = p.buckets.length
    for (const i of [0, Math.floor(n / 4), Math.floor(n / 2), Math.floor((3 * n) / 4), n - 1]) {
      axis.createSpan({ text: p.buckets[i].start.toLocaleDateString(undefined, { month: 'short' }) })
    }
  }
  const legend = parent.createDiv('ins-goal-legend')
  const item = (cls: string, text: string) => { const s = legend.createSpan(); s.createSpan({ cls: `ins-goal-key ${cls}` }); s.appendText(text) }
  item('is-met', `${formatNumber(goal.target)} or more`)
  item('is-missed', 'fewer')
  legend.createSpan({ text: `dashed line = ${formatNumber(goal.target)} · outlined = this ${goal.period}` })
}

/**
 * One goal as a card: title, headline and bar; "numbers" adds the figures under
 * the bar, "chart" adds them and the chart.
 */
export function renderGoalCard(parent: HTMLElement, app: App, settings: InsightsSettings, goal: Goal, show: GoalShow): HTMLElement {
  const card = parent.createDiv('ins-card ins-goal-card')
  const head = card.createDiv('ins-card-title')
  head.createSpan({ text: goal.name || 'Untitled goal' })
  const result = computeGoal(app, settings, goal)
  if ('problems' in result) {
    card.addClass('ins-embed-problem')
    const list = card.createEl('ul')
    for (const p of result.problems) list.createEl('li', { text: p })
    return card
  }
  renderGoalBody(card, goal, result.progress, show)
  return card
}

export function renderGoalBody(card: HTMLElement, goal: Goal, p: GoalProgress, show: GoalShow) {
  if (show === 'line') {
    // Just the bar (and today's mark); the figures are on hover
    card.addClass('is-line')
    renderBar(card, goal, p)
    const tip = card.createDiv()
    renderHeadline(tip, goal, p)
    card.querySelector('.ins-goal-bar')?.setAttribute('aria-label', tip.innerText.replace(/\s+/g, ' ').trim())
    tip.remove()
    return
  }
  renderHeadline(card, goal, p)
  renderBar(card, goal, p)
  if (show === 'bar') return
  renderNumbers(card, goal, p)
  if (show === 'chart') renderGoalChart(card, goal, p)
}

/** The figures and chart under a goal's bar (the Goals page shows them when a goal is opened). */
export function renderGoalDetail(parent: HTMLElement, goal: Goal, p: GoalProgress) {
  renderNumbers(parent, goal, p)
  renderGoalChart(parent, goal, p)
}

function renderGoalChart(parent: HTMLElement, goal: Goal, p: GoalProgress) {
  if (goal.period === 'whole') renderLineChart(parent, goal, p)
  else renderColumns(parent, goal, p)
}
