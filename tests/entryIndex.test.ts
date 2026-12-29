import { describe, it, expect } from 'vitest'
import { EntryIndex, NoteContent, NoteFile, NoteHost, nameOf } from '../src/entryIndex'
import type { Source } from '../src/journal'

const JOURNAL: Source = { kind: 'tag', value: 'journal' }

/** A small vault; `reads` counts how often a note's content is looked up. */
class Vault implements NoteHost {
  notes = new Map<string, NoteContent | null>()
  reads = 0
  set(path: string, frontmatter: Record<string, unknown> = {}, tags: string[] = [], links: string[] = []) {
    this.notes.set(path, { frontmatter, tags: tags.map(t => `#${t}`), links })
  }
  file = (path: string): NoteFile | null =>
    this.notes.has(path) ? { path, basename: path.split('/').pop()!.replace(/\.md$/, ''), ctime: 0 } : null
  files = () => [...this.notes.keys()].map(p => this.file(p)!)
  content = (path: string) => { this.reads++; return this.notes.get(path) ?? null }
  // Like Obsidian: by full path, else by file name (the shortest path wins)
  resolve = (link: string) => {
    if (this.notes.has(`${link}.md`)) return this.file(`${link}.md`)
    const found = [...this.notes.keys()].filter(p => nameOf(p) === nameOf(link)).sort((a, b) => a.length - b.length || a.localeCompare(b))
    return found.length ? this.file(found[0]) : null
  }
}

function setup() {
  const vault = new Vault()
  vault.set('2026-01-01.md', { mood: 'happy', tea: '[[Chai]]' }, ['journal'], ['Chai'])
  vault.set('2026-01-02.md', { mood: 'calm' }, ['journal'])
  vault.set('Chai.md', { type: 'black' }, ['tea'])
  vault.set('Shopping.md', { shop: 'corner' })
  const index = new EntryIndex(vault)
  return { vault, index, read: () => index.read(JOURNAL, 'date') }
}

describe('nameOf', () => {
  it('is what a link and its note have in common', () => {
    expect(nameOf('Media/Tea/Chai.md')).toBe('chai')
    expect(nameOf('Tea/Chai#Brewing')).toBe('chai')
    expect(nameOf('Chai')).toBe('chai')
  })
})

describe('EntryIndex', () => {
  it('reads the notes of a source, newest first, with their links followed', () => {
    const entries = setup().read()
    expect(entries.map(e => e.title)).toEqual(['2026-01-02', '2026-01-01'])
    expect(entries[1].props['tea>type']).toEqual([{ key: 'black', label: 'black' }])
    expect(entries[1].props['@linked:tea']).toEqual([{ key: 'chai', label: 'Chai' }])
  })

  it('gives the same array, without reading notes, when nothing changed', () => {
    const { vault, read } = setup()
    const first = read()
    vault.reads = 0
    expect(read()).toBe(first)
    expect(vault.reads).toBe(0)
  })

  it('gives the same array when only other notes changed', () => {
    const { vault, index, read } = setup()
    const first = read()
    vault.set('Shopping.md', { shop: 'market' })
    index.noteChanged('Shopping.md')
    expect(read()).toBe(first)
  })

  it('picks up edits, and keeps the array it gave before as it was', () => {
    const { vault, index, read } = setup()
    const first = read()
    vault.set('2026-01-02.md', { mood: 'sad' }, ['journal'])
    index.noteChanged('2026-01-02.md')
    expect(read()[0].props.mood[0].key).toBe('sad')
    expect(first[0].props.mood[0].key).toBe('calm')
  })

  it('picks up edits to linked notes', () => {
    const { vault, index, read } = setup()
    read()
    vault.set('Chai.md', { type: 'spiced' }, ['tea'])
    index.noteChanged('Chai.md')
    expect(read()[1].props['tea>type'][0].key).toBe('spiced')
  })

  it('follows notes in and out of the source', () => {
    const { vault, index, read } = setup()
    read()
    vault.set('2026-01-02.md', { mood: 'calm' })
    vault.set('Shopping.md', { date: '2026-02-01' }, ['journal'])
    index.noteChanged('2026-01-02.md')
    index.noteChanged('Shopping.md')
    expect(read().map(e => e.title)).toEqual(['Shopping', '2026-01-01'])
  })

  it('follows a link when its note is made, renamed or deleted', () => {
    const { vault, index, read } = setup()
    vault.notes.delete('Chai.md')
    expect(read()[1].props['tea>type']).toBeUndefined()
    vault.set('Drinks/Chai.md', { type: 'black' }, ['tea'])
    index.noteChanged('Drinks/Chai.md')
    expect(read()[1].props['tea>type'][0].key).toBe('black')
    vault.notes.delete('Drinks/Chai.md')
    index.noteChanged('Drinks/Chai.md')
    expect(read()[1].props['tea>type']).toBeUndefined()
  })

  it('looks again at notes Obsidian had not read yet, but does not redraw meanwhile', () => {
    const { vault, read } = setup()
    vault.notes.set('Chai.md', null)
    vault.notes.set('2026-01-03.md', null)
    const first = read()
    expect(first).toHaveLength(2)
    expect(read()).toBe(first)
    vault.set('Chai.md', { type: 'black' }, ['tea'])
    vault.set('2026-01-03.md', {}, ['journal'])
    const later = read()
    expect(later).toHaveLength(3)
    expect(later[2].props['tea>type'][0].key).toBe('black')
  })

  it('reads again after clear', () => {
    const { vault, index, read } = setup()
    read()
    vault.notes.delete('2026-01-01.md')
    index.clear()
    expect(read()).toHaveLength(1)
  })

  it('always matches reading everything again, whatever changes', () => {
    let seed = 7
    const pick = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n }
    const vault = new Vault()
    const path = () => `${['', 'A/', 'B/C/'][pick(3)]}n${pick(12)}.md`
    const write = (p: string) => {
      const link = () => `${['', 'A/', 'B/C/'][pick(3)]}n${pick(12)}`
      vault.set(p, { date: `2026-01-${10 + pick(9)}`, mood: `m${pick(4)}`, rel: [`[[${link()}]]`] }, [['journal', 'tea', 'journal/sub'][pick(3)]], [link(), link()])
    }
    for (let i = 0; i < 15; i++) write(path())
    const index = new EntryIndex(vault)
    const sources: Source[] = [JOURNAL, { kind: 'folder', value: 'A' }, { kind: 'all', value: '' }]
    for (let i = 0; i < 600; i++) {
      const p = path()
      const what = pick(4)
      if (what === 0) vault.notes.delete(p)
      else if (what === 1 && vault.notes.has(p)) {
        const to = path()
        const content = vault.notes.get(p)!
        vault.notes.delete(p)
        vault.notes.set(to, content)
        index.noteChanged(to)
      } else write(p)
      index.noteChanged(p)
      if (pick(3) === 0) continue  // several changes before a read
      for (const s of sources) expect(index.read(s, 'date')).toEqual(new EntryIndex(vault).read(s, 'date'))
    }
  })
})
