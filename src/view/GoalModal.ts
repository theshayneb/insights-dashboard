import { App, Modal, Notice, Setting } from 'obsidian'
import type { InsightsSettings } from '../settings'
import { Goal, GoalAggregate, GoalPeriod, GoalShow, parseDay } from '../goals'
import { countValues, dimensionKind, valuesOf } from '../journal'
import { parseNotes, notesText, resolveDimension } from '../embed'
import { Model, buildModel } from './cards'

/** Creates or edits a goal; `onSave` gets the edited copy. */
export class GoalModal extends Modal {
  private readonly goal: Goal
  private insModel: Model | null = null
  private insModelFor = ''

  constructor(app: App, private readonly settings: InsightsSettings, goal: Goal, private readonly onSave: (goal: Goal) => void) {
    super(app)
    this.goal = structuredClone(goal)
  }

  /** The notes the goal reads, for suggesting property names and values (worked out once per source). */
  private model(): Model | null {
    const key = notesText(this.goal.source)
    if (this.insModelFor !== key) {
      this.insModelFor = key
      this.insModel = buildModel(this.app, {
        source: this.goal.source, dateProperty: this.settings.dateProperty, ignoredProperties: this.settings.ignoredProperties,
        tracked: '', compare: [], filters: [], range: 'all', valueColors: {},
      })
    }
    return this.insModel
  }

  onOpen() {
    this.setTitle(this.goal.name ? 'Edit goal' : 'New goal')
    this.modalEl.addClass('ins-goal-modal')
    this.draw()
  }

  private draw() {
    const { contentEl } = this
    contentEl.empty()
    const g = this.goal
    const uid = `ins-goal-${Date.now()}`
    const datalist = (id: string, options: string[]) => {
      const list = contentEl.createEl('datalist', { attr: { id } })
      for (const o of options) list.createEl('option', { attr: { value: o } })
    }
    const m = this.model()
    // Properties, including linked ones ("Linked #book"); not the date dimensions
    const propertyNames = m ? m.dims.filter(d => dimensionKind(d.id) !== 'date').map(d => d.name) : []
    datalist(`${uid}-props`, propertyNames)

    new Setting(contentEl).setName('Name').addText(t => t.setValue(g.name).onChange(v => { g.name = v }))

    new Setting(contentEl)
      .setName('Notes')
      .setDesc('A tag such as #journal_entry, a folder path ending in /, or the word all.')
      .addText(t => {
        t.setValue(notesText(g.source))
        t.inputEl.addEventListener('change', () => {
          const source = parseNotes(t.getValue())
          if (source) { g.source = source; this.draw() }
        })
      })

    new Setting(contentEl)
      .setName('Add up')
      .addDropdown(d => d
        .addOption('total', 'Total of a number property')
        .addOption('average', 'Average of a number property')
        .addOption('count', 'Count of notes')
        .addOption('distinct', 'Count of different values')
        .setValue(g.aggregate)
        .onChange(v => { g.aggregate = v as GoalAggregate; this.draw() }))

    if (g.aggregate !== 'count') {
      const desc = g.aggregate === 'distinct'
        ? 'Whose values to count, such as linked #book: each counts once, on the last note it appears in.'
        : 'The number to add up, such as steps.'
      new Setting(contentEl).setName('Property').setDesc(desc).addText(t => {
        t.setValue(g.property).onChange(v => { g.property = v })
        t.inputEl.setAttribute('list', `${uid}-props`)
      })
    }

    // "Where": only notes whose property includes a value, e.g. Activities includes exercise
    const where = new Setting(contentEl)
      .setName('Only notes where')
      .setDesc('Optional. Separate several values with commas to count notes that have any of them.')
    where.addButton(b => b.setButtonText('Add condition').onClick(() => { g.where.push({ dim: '', value: '' }); this.draw() }))
    g.where.forEach((w, i) => {
      const dim = m ? resolveDimension(m.dims, w.dim) : undefined
      const values = m && dim ? countValues(m.all, e => valuesOf(e, dim.id)).map(v => v.label) : []
      datalist(`${uid}-v${i}`, values)
      new Setting(contentEl)
        .setClass('ins-goal-where')
        .addText(t => {
          t.setPlaceholder('Property').setValue(w.dim)
          t.inputEl.setAttribute('list', `${uid}-props`)
          t.inputEl.addEventListener('change', () => { w.dim = t.getValue(); this.draw() })
        })
        .addText(t => {
          t.setPlaceholder('Values').setValue(w.value).onChange(v => { w.value = v })
          t.inputEl.setAttribute('list', `${uid}-v${i}`)
        })
        .addExtraButton(b => b.setIcon('x').setTooltip('Remove condition').onClick(() => { g.where.splice(i, 1); this.draw() }))
      // "includes" between the two fields
      const fields = contentEl.lastElementChild?.querySelectorAll('input')
      fields?.[0]?.after(createSpan({ text: 'includes', cls: 'ins-goal-includes' }))
    })

    new Setting(contentEl)
      .setName('Target')
      .addText(t => {
        t.inputEl.type = 'number'
        t.setValue(g.target ? String(g.target) : '').onChange(v => { g.target = Number(v) || 0 })
      })
      .addDropdown(d => d
        .addOption('whole', 'For the whole time')
        .addOption('week', 'Per week')
        .addOption('month', 'Per month')
        .setValue(g.period)
        .onChange(v => { g.period = v as GoalPeriod }))

    new Setting(contentEl)
      .setName('Dates')
      .setDesc('By each note’s date. Partial weeks or months at either end are skipped for weekly and monthly targets.')
      .addText(t => { t.inputEl.type = 'date'; t.setValue(g.start).onChange(v => { g.start = v }) })
      .addText(t => { t.inputEl.type = 'date'; t.setValue(g.end).onChange(v => { g.end = v }) })

    new Setting(contentEl).addButton(b => b.setButtonText('Save').setCta().onClick(() => {
      const problem = !g.name.trim() ? 'Give the goal a name.'
        : !(g.target > 0) ? 'Set a target above 0.'
          : !parseDay(g.start) || !parseDay(g.end) ? 'Set both dates.'
            : g.aggregate !== 'count' && !g.property.trim() ? 'Say which property to use.'
              : this.settings.goals.some(x => x.id !== g.id && x.name.trim().toLowerCase() === g.name.trim().toLowerCase())
                ? 'Another goal has this name; embeds find goals by name.' : ''
      if (problem) { new Notice(problem); return }
      g.name = g.name.trim()
      g.where = g.where.filter(w => w.dim.trim() && w.value.trim())
      this.close()
      this.onSave(g)
    }))
  }

  onClose() {
    this.contentEl.empty()
  }
}

/** Asks how an embedded goal should look, then hands back the choice. */
export class GoalStyleModal extends Modal {
  constructor(app: App, private readonly onPick: (show: GoalShow) => void) {
    super(app)
  }

  onOpen() {
    this.setTitle('How should the embedded goal look?')
    const options: { show: GoalShow; name: string; desc: string }[] = [
      { show: 'line', name: 'Line only', desc: 'Name and progress bar, with the mark for today. The percentage shows on hover.' },
      { show: 'bar', name: 'Bar', desc: 'Name, percentage and progress bar.' },
      { show: 'numbers', name: 'Bar with numbers', desc: 'Adds the totals and what’s needed to finish.' },
      { show: 'chart', name: 'Chart', desc: 'Adds a chart: the running total against the target, or one column per week or month.' },
    ]
    for (const o of options) {
      new Setting(this.contentEl).setName(o.name).setDesc(o.desc).addButton(b => b.setButtonText('Copy').onClick(() => {
        this.close()
        this.onPick(o.show)
      }))
    }
  }

  onClose() {
    this.contentEl.empty()
  }
}
