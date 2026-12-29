import { App, Events, MarkdownRenderChild, debounce } from 'obsidian'
import type { InsightsSettings } from '../settings'
import { findGoal, parseGoalEmbed } from '../goals'
import type { JournalEntry } from '../journal'
import { dateText, readEntries } from './cards'
import { renderGoalCard } from './GoalCard'

export const GOAL_BLOCK = 'insights-goal'

/** Fired when the plugin's settings are saved, so goal blocks pick up edited goals. */
export const SETTINGS_SAVED = 'insights-dashboard:settings-saved'

/** An `insights-goal` block: one goal, drawn live from its notes. */
export class GoalBlock extends MarkdownRenderChild {
  private readonly insRefresh = debounce(() => { if (this.insIsStale()) this.insRender() }, 2000, true)
  private insDrawn: { entries: JournalEntry[]; day: string } | null = null  // what the card shows

  constructor(
    containerEl: HTMLElement,
    private readonly app: App,
    private readonly source: string,
    private readonly settings: () => InsightsSettings,
  ) {
    super(containerEl)
  }

  onload() {
    this.insRender()
    this.registerEvent(this.app.metadataCache.on('changed', () => this.insRefresh()))
    this.registerEvent(this.app.vault.on('delete', () => this.insRefresh()))
    this.registerEvent(this.app.vault.on('rename', () => this.insRefresh()))
    this.registerEvent((this.app.workspace as Events).on(SETTINGS_SAVED, () => this.insRender()))
  }

  onunload() {
    this.insRefresh.cancel()
  }

  /** Most changes are to other notes: only redraw for the goal's own, or on a new day. */
  private insIsStale(): boolean {
    const name = parseGoalEmbed(this.source).goal
    const goal = name ? findGoal(this.settings().goals, name) : undefined
    if (!goal || !this.insDrawn) return !!goal
    return this.insDrawn.day !== dateText(new Date())
      || this.insDrawn.entries !== readEntries(this.app, goal.source, this.settings().dateProperty)
  }

  private insRender() {
    this.insDrawn = null
    const el = this.containerEl
    el.empty()
    const spec = parseGoalEmbed(this.source)
    const goal = spec.goal ? findGoal(this.settings().goals, spec.goal) : undefined
    const problems = [...spec.errors]
    if (spec.goal && !goal) problems.push(`No goal called "${spec.goal}". Goals are on the dashboard's Goals page.`)
    if (problems.length || !goal) {
      const card = el.createDiv('ins-card ins-embed ins-embed-problem')
      card.createDiv({ text: 'Insights goal', cls: 'ins-card-title' })
      const list = card.createEl('ul')
      for (const p of problems) list.createEl('li', { text: p })
      card.createDiv({ text: 'Tip: use "Copy as embed" on the Goals page to get a working block.', cls: 'ins-hint' })
      return
    }
    this.insDrawn = { entries: readEntries(this.app, goal.source, this.settings().dateProperty), day: dateText(new Date()) }
    renderGoalCard(el, this.app, this.settings(), goal, spec.show).addClass('ins-embed')
  }
}
