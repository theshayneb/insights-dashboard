# Insights Dashboard

An Obsidian plugin that turns the properties of your notes, and of the notes they link to, into dashboards: how often each value comes up, and what goes with what.

- **Journal:** how often you feel Great, and whether it goes with the weather, your activities, the day of week, the season, or the tea you drank.
- **Songs:** which songs are most often your SOTD, and which artists (through each song note's Artist).
- **Outfits:** of the outfits you rated 🩷, which wardrobe items are in them more often than usual.
- **Teas:** which teas you drink in which season, so you know what to order.

## Install with BRAT

1. Install **BRAT** from Community plugins.
2. BRAT → **Add beta plugin** → `theshayneb/insights-dashboard`.
3. Enable **Insights Dashboard**, then click the smiley in the ribbon (or run "Insights Dashboard: Open dashboard").

## Dashboards

Pick a dashboard at the top left, or **New dashboard…** for the notes with a tag (e.g. `#outfit`), in a folder, or all notes. Each one remembers its own choices.

Each dashboard has **tabs**, one per question (e.g. "Mood", "Teas"): **+** adds one, and the active tab's ▾ menu renames, duplicates or removes it. On a tab:

- **Track**: what the charts are about (Mood, Rating, Season, …), picked from a search box. **Number of notes** makes every chart plain counts of the notes, e.g. with a filter on Activities: headache, headache days per weekday, month and weather.
- **Compare with**: what it's compared with; **+ Add** searches the notes' own properties, **linked** ones, and dates (Day of week, Season, Year, Month of year).
- **Bars**: % of each group, or note counts.
- **Filters**: click a pie slice, a bar or a list row to narrow everything to it; stack several; "Search these notes" opens the matching notes.
- **Minimum**: the funnel on a card shows only values in at least N notes (e.g. songs linked 3+ times).
- **Customize**: hide cards and tiles, drag cards around (into either column), and pick a color for each value (colors match by words, so "great" also colors "😄 great").

### Linked notes

- A property that links to notes, like `SOTD: "[[Blue Song]]"`, brings in the linked notes' properties: **SOTD → Artist**.
- Notes linked anywhere in a note (properties or text) are grouped by their tags: **Linked #tea**, **Linked #wardrobe_item**.

## Goals

The **Goals** button on the dashboard opens your goals. **New goal** asks for:

- **Notes**: `#journal_entry`, a folder ending in `/`, or `all`.
- **Add up**: the **total** of a number property (Steps), its **average** (Sleep), a **count** of notes, or a **count of different values**: each value of a property once, dated by the last note it appears in (e.g. books linked from journal entries: **Linked #book**, one book at a time, counts in the month you finished it).
- **Only notes where** (optional): a property includes a value, e.g. Activities includes exercise. List several, separated by commas, to count notes with any of them: `👟 exercise, ☮️ yoga`.
- **Target**: for the whole time, **per week** (Sunday to Saturday) or **per month**.
- **Dates**: by each note's date; partial weeks or months at either end are skipped.

Examples: *Steps 2027* (total of Steps, target 3,650,000, 1 Jan–31 Dec 2027) reads "68.2% (55% through year)". *Movement 3× per week* (count of notes where Activities includes exercise, target 3 per week) reads "14 of 28 weeks (50% of weeks so far · this week 2 of 3)".

**Copy as embed** on a goal asks how it should look (line only, bar, bar with numbers, or chart) and copies a block for any note:

````
```insights-goal
goal: Steps 2027
show: chart
```
````

`show` is `line` (name and progress bar only), `bar`, `numbers` or `chart`; goals are found by name.

## Cards in notes

Every dashboard card has a **Copy as embed** button (top right, on hover). Paste the result into any note to show that card there, kept up to date:

````
```insights
notes: #journal_entry
show: count
of: Related → #song
```
````

| Option | Meaning |
| --- | --- |
| `notes` | `#tag`, `Folder/` or `all` |
| `show` | `count` (pie or ranked list), `breakdown`, `trend` or `links` ("What goes with …") |
| `of` | what to count, or the groups of a breakdown |
| `track` | what breakdowns, trends and links are about (e.g. `Mood`) |
| `compare` | for `links`: what to look in, comma-separated |
| `filter` | `Property = value`, one per line; `Property = a, b` matches either |
| `range` | `3 months`, `6 months`, `12 months` or `all` |
| `bars` | `count` for counts instead of % |
| `min` | only values in at least this many notes, e.g. `3` |
| `title` | your own title |

Properties are written as on the dashboard: `Weather`, `SOTD → Artist`, `Related → #song` (only the Related links to notes tagged #song), `Linked #tea`, `Day of week`.

## Purchases from PennyWallet

In any note, add

````
```insights-purchases
```
````

(or run **Insert purchases block**) to see the PennyWallet transactions about it: those whose note links to it, like `[[Masala Chai]] 2 tins`, or that are tagged with its name, like `masala_chai`. You get how many times you bought it, the total, when you last did, how often you usually do and when the next one is due, and the list (click one to open its month).

Options, one per line: `name: Chai, Masala Chai` (match these instead of the note's name), `tag: tea` (also match this tag), `limit: 50` (rows listed).

## Your notes

```yaml
---
tags: journal_entry
date: 2026-10-10
Mood: Great
Weather: Sunny
Tea: "[[Masala Chai]]"
SOTD: "[[Blue Song]]"
---
```

- Property names ignore case. Values can be lists or comma-separated text; `[[links]]` show their name.
- Numbers (1–5) are shown low to high. A note with two values counts half to each.
- A note's date comes from `date`, else a date in the file name (`2026-10-10`), else the file creation date.
- Seasons are northern-hemisphere (spring is March–May).

**Settings → Insights Dashboard** has the dashboards, the date property, and properties to ignore.
