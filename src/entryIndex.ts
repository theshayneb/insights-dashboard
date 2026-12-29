// Keeps the notes read for dashboards and embeds, so a change to one note re-reads
// that note (and the notes linking to it) instead of the whole vault. No Obsidian
// imports, so it is unit-testable; `view/cards.ts` connects it to the vault.

import { JournalEntry, LinkedNote, Source, buildEntry, matchesSource } from './journal'

/** A note file, as far as the index needs it. */
export interface NoteFile {
  path: string
  basename: string
  ctime: number
}

/** What Obsidian has read from a note. */
export interface NoteContent {
  frontmatter: Record<string, unknown> | undefined
  tags: string[]
  links: string[]  // link targets, from properties and text
}

/** The vault, as the index sees it. */
export interface NoteHost {
  files: () => NoteFile[]
  file: (path: string) => NoteFile | null
  /** Null while Obsidian hasn't read the note yet. */
  content: (path: string) => NoteContent | null
  /** The note a link goes to; null when there is none (or it isn't a note). */
  resolve: (link: string, from: string) => NoteFile | null
}

interface Kept {
  entry: JournalEntry
  names: Set<string>  // see nameOf: the notes its links could go to
}

/** The notes of one source, read with one date property. */
interface SourceNotes {
  source: Source
  dateProperty: string
  notes: Map<string, Kept>      // by path
  byName: Map<string, Set<string>>  // name → paths of the notes with a link to it
  unread: Set<string>           // notes (or linked notes) Obsidian hadn't read yet: look again next time
  changed: Set<string>          // paths changed since the last read
  sorted: JournalEntry[]
}

const MAX_SOURCES = 8  // sources kept; the one used longest ago goes first

/** File name in lower case, without folders and ".md": what a link to a note ends with, whatever its folder. */
export function nameOf(pathOrLink: string): string {
  const target = pathOrLink.replace(/\u00A0/g, ' ').split(/[#|]/)[0].trim()
  return target.slice(target.lastIndexOf('/') + 1).replace(/\.md$/i, '').normalize('NFC').toLowerCase()
}

export class EntryIndex {
  private readonly kept = new Map<string, SourceNotes>()

  constructor(private readonly host: NoteHost) {}

  /** A note was made, edited, deleted or renamed (call it with the old and the new path). */
  noteChanged(path: string) {
    for (const s of this.kept.values()) s.changed.add(path)
  }

  /** Forget everything, e.g. when a whole folder moved. */
  clear() {
    this.kept.clear()
  }

  /**
   * The source's notes as entries, newest first, with their links followed (see
   * buildEntry). It is the same array as last time when none of them changed. Shared
   * by everything that reads the source, so don't modify it.
   */
  read(source: Source, dateProperty: string): JournalEntry[] {
    const key = JSON.stringify([source.kind, source.kind === 'all' ? '' : source.value, dateProperty])
    let s = this.kept.get(key)
    if (s) {
      this.kept.delete(key)  // put back last: used most recently
      this.kept.set(key, s)
      this.update(s)
      return s.sorted
    }
    s = {
      source: { ...source }, dateProperty,
      notes: new Map(), byName: new Map(), unread: new Set(), changed: new Set(), sorted: [],
    }
    const linked = this.linkedNotes()
    for (const file of this.host.files()) this.readNote(s, file, linked)
    this.sort(s)
    this.kept.set(key, s)
    if (this.kept.size > MAX_SOURCES) this.kept.delete(this.kept.keys().next().value!)
    return s.sorted
  }

  private update(s: SourceNotes) {
    for (const path of s.unread) {
      if (this.host.file(path) && !this.host.content(path)) continue
      s.unread.delete(path)
      s.changed.add(path)
    }
    if (s.changed.size === 0) return
    // The changed notes, and the ones with a link that goes to them or might now
    const paths = new Set(s.changed)
    for (const path of s.changed) for (const p of s.byName.get(nameOf(path)) ?? []) paths.add(p)
    s.changed.clear()

    const linked = this.linkedNotes()
    let different = false
    for (const path of paths) {
      const had = this.forget(s, path)
      const file = this.host.file(path)
      const has = file ? this.readNote(s, file, linked) : false
      if (had || has) different = true
    }
    if (different) this.sort(s)
  }

  private sort(s: SourceNotes) {
    s.sorted = [...s.notes.values()].map(k => k.entry)
      .sort((a, b) => b.date.getTime() - a.date.getTime() || a.path.localeCompare(b.path))
  }

  /** Reads a note into the source, if it belongs there. */
  private readNote(s: SourceNotes, file: NoteFile, linked: (file: NoteFile) => LinkedNote | null): boolean {
    if (s.source.kind === 'folder' && !matchesSource(s.source, { path: file.path, tags: [] })) return false
    const content = this.host.content(file.path)
    if (!content) {
      s.unread.add(file.path)
      return false
    }
    if (!matchesSource(s.source, { path: file.path, tags: content.tags })) return false

    const names = new Set<string>()
    const found = new Map<string, LinkedNote | null>()
    const resolve = (link: string): LinkedNote | null => {
      const known = found.get(link)
      if (known !== undefined) return known
      names.add(nameOf(link))
      const dest = this.host.resolve(link, file.path)
      const note = dest ? linked(dest) : null
      if (dest) names.add(nameOf(dest.path))
      if (dest && !note) s.unread.add(dest.path)
      const result = note ?? (dest ? { name: dest.basename, frontmatter: undefined, tags: [] } : null)
      found.set(link, result)
      return result
    }
    const entry = buildEntry(file, content.frontmatter, s.dateProperty, { resolve, outgoing: content.links })
    s.notes.set(file.path, { entry, names })
    for (const name of names) {
      const paths = s.byName.get(name)
      if (paths) paths.add(file.path)
      else s.byName.set(name, new Set([file.path]))
    }
    return true
  }

  /** Takes a note out of the source; true when it was in it. */
  private forget(s: SourceNotes, path: string): boolean {
    const kept = s.notes.get(path)
    if (!kept) return false
    s.notes.delete(path)
    for (const name of kept.names) {
      const paths = s.byName.get(name)
      paths?.delete(path)
      if (paths?.size === 0) s.byName.delete(name)
    }
    return true
  }

  /** Linked notes, each looked up once per read (many entries link to the same ones). */
  private linkedNotes(): (file: NoteFile) => LinkedNote | null {
    const notes = new Map<string, LinkedNote | null>()
    return (file) => {
      let note = notes.get(file.path)
      if (note === undefined) {
        const content = this.host.content(file.path)
        note = content && { name: file.basename, frontmatter: content.frontmatter, tags: content.tags.map(t => t.replace(/^#/, '')) }
        notes.set(file.path, note)
      }
      return note
    }
  }
}
