# Changelog

## [0.0.20] - 2026-12-29

### Fixed
- Goals and cards embedded in notes no longer make Obsidian lag after every edit, such as ticking a checkbox. Each one used to read the whole vault again whenever any note changed. Now they share the notes already read, only re-read the ones that changed (and the notes linking to them), and only redraw when their own notes changed. Opening a note with several goals is faster too.

## [0.0.19] - 2026-12-28

- When what you track is a number (a 1–5 Rating, Steps…), each "Compare with" card starts with every group's average, highest first, with all notes' average to compare with. For example, track Rating and compare with Daily_Question to see your average answer to each question. Click a row to filter by it.

## [0.0.18] - 2026-12-14

### Added
- Track **Number of notes**: every chart simply counts the notes, by day of week, month of year, weather, year and anything else you compare with. With a filter (e.g. Activities: headache) that charts just those days, e.g. headache days per weekday or per month. Pies show for compared properties (e.g. Weather); there's no one-slice pie, "What goes with" card or %/Count switch, since there's only one thing being counted.

## [0.0.17] - 2026-12-14

### Added
- Goal embeds can be just the line: `show: line` shows the goal's name and progress bar (with the mark for today on whole-time goals), without the percentage; it shows on hover. "Copy as embed" offers it as **Line only**.

## [0.0.16] - 2026-12-14

### Added
- Goals can add up a **count of different values**: each different value of a property counts once, dated by the last note it appears in. For "a book a month" from journal entries: notes `#journal_entry`, property **Linked #book** (or e.g. "Related → #book"), target 1 per month. Reading one book at a time, a book counts in the month of the last entry that mentions it, so one read from 25 January to 3 February is a February book; the book you're reading now counts for this month until you mention it again next month.
- The goal's property field suggests linked properties too ("Linked #book", "Related → #book").

## [0.0.15] - 2026-12-14

### Changed
- Goals embedded in notes are smaller still: the name is 11.2px (was 14px), the percentage 12px (was 17px) and the bracketed part 10px (was 12px). The Goals page is unchanged.

## [0.0.14] - 2026-12-14

### Added
- A goal's condition can list several values separated by commas, e.g. Activities includes `👟 exercise, ☮️ yoga`: a note counts if it has any of them (and counts once if it has several). A value that doesn't match anything is reported, so typos show up.
- The same works in card embeds: `filter: Weather = Rainy, Cloudy`.

## [0.0.13] - 2026-12-13

### Changed
- Goals embedded in notes are much more compact: smaller title, percentage (17px instead of 26px), bar and figures, and less padding, so they sit among other small cards. The Goals page is unchanged.

## [0.0.12] - 2026-12-13

### Added
- Goals: the **Goals** button on the dashboard opens a page of goals, each following a number in your notes between two dates. A goal reads notes with a tag, in a folder, or all notes, and adds up a **total** (e.g. Steps), an **average** (e.g. Sleep) or a **count** of notes, optionally only notes where a property includes a value (e.g. Activities includes exercise). Its target is for the whole time, or **per week** (Sunday to Saturday) or **per month**; partial weeks or months at either end are skipped.
  - Whole-time goals read "68.2% *(55% through year)*", with a bar marking how far through the dates you are, the figures, the pace needed to finish, and a chart of the running total against the target. Green when ahead of the calendar (averages: at the target), orange when a little behind, red when further behind.
  - Weekly and monthly goals read "14 of 28 weeks *(50% of weeks so far · this week 2 of 3)*", with one column per week or month (green when the target was met) and what's still needed this week.
  - Click a goal to see its figures and chart; edit, copy as embed or remove it from its row.
- Goals in notes: **Copy as embed** asks for bar, bar with numbers, or chart, and copies an `insights-goal` block:
  ````
  ```insights-goal
  goal: Steps 2027
  show: chart
  ```
  ````
  It redraws when your notes or the goal change.

## [0.0.11] - 2026-10-11

### Added
- A minimum per card: the funnel button on a pie, list, breakdown or "What goes with…" card shows only values (or groups) in at least that many notes, e.g. songs linked 3 times or more. The card shows a "≥ 3" badge (click to change, empty to remove) and says how many were left out. Embeds take it as `min: 3`, and "Copy as embed" includes it.

### Fixed
- Pies show every value, however small: values under 1% were lumped into "Other", which hid ratings like 🩷. Slivers read "<1%".
- Values that are only emoji (🩷, ⭐⭐⭐) no longer share colors or match each other's filters.

## [0.0.10] - 2026-10-11

### Added
- Cards in notes: every dashboard card has a **Copy as embed** button (top right of the card, shown on hover). Paste it into any note and the card is drawn there, live from your notes, e.g.
  ````
  ```insights
  notes: #journal_entry
  show: count
  of: Related → #song
  ```
  ````
  Options: `notes` (#tag, folder/ or all), `show` (count, breakdown, trend or links), `of`, `track`, `compare`, `filter: Property = value` (one per line), `range` (3 months, 6 months, 12 months or all), `bars: count`, `title`. Colors chosen on a dashboard for the same notes apply. A block with a mistake says what's wrong.
- Link properties split by the tag of the notes they link to: "Related → #song" counts only the Related links to notes tagged #song. Find them under "Through Related" in the picker.

### Changed
- Ranked "most often" lists use one color.

## [0.0.9] - 2026-10-11

### Changed
- A **+ New dashboard** button next to the dashboard picker (it used to be hidden at the bottom of the picker). The new-dashboard window explains the outfit example and says when the tag or folder is missing instead of doing nothing.

## [0.0.8] - 2026-10-11

### Changed
- The Track, Compare with and Add filter picker is organized into collapsible sections, each sorted alphabetically: **Properties** (the notes' own), **Linked notes by tag**, one **Through …** section per link property (e.g. "Through SOTD": Album, Artist, …), and **Dates**. Each section shows how many it holds; open sections are remembered until Obsidian restarts. Typing in the search box opens every section with a match, and Enter picks the first one.

## [0.0.7] - 2026-10-10

### Added
- Tabs: each dashboard has tabs, one per question (e.g. "Mood", "Teas", "Songs"), each with its own tracked property, comparisons, filters and card layout. **+** adds a tab (pick what it tracks); the active tab's ▾ menu renames, duplicates or removes it. Range, % / Count and colors are shared by a dashboard's tabs.

### Changed
- "Compare with" shows only what you compare with (× to remove) and **+ Add**, which opens a search box over every property, linked property and date, with how many notes have each. "Track" and "Add filter" use the same search instead of long lists.
- Day of week, Season, Month of year and Year breakdowns are half width, so two sit side by side.

### Fixed
- Chosen colors now apply to values with emoji or punctuation: "great" colors "😄 great". Your Great / Good / Okay / Bad colors and their order now show up.

## [0.0.6] - 2026-10-10

### Added
- Purchases block: put
  ````
  ```insights-purchases
  ```
  ````
  in a note (or run "Insert purchases block") to list the PennyWallet transactions whose note links to it (e.g. "[[Masala Chai]] 2 tins") or that are tagged with its name (e.g. `masala_chai`); aliases count too. It shows how many times you bought it, the total, when you last did, how often you usually do and when the next one is due, then the transactions (click one to open its month). Options, one per line: `name: Other name, …`, `tag: tea`, `limit: 50`.
- Settings → PennyWallet folder, if it isn't PennyWallet Mod's own setting.

## [0.0.5] - 2026-10-10

### Added
- Dashboards for any part of the vault: pick one at the top left, or "New dashboard…" for the notes with a tag, in a folder, or all notes. Each dashboard keeps its own choices (what it tracks and compares, filters, cards, colors). Settings → Dashboards lists them, with "Reset layout" and remove.
- Linked notes: a property that links to notes (e.g. `SOTD: [[Song]]`) brings in the linked notes' properties, such as "SOTD → Artist". Notes linked anywhere in a note (properties or text) are grouped by their tags, such as "Linked #tea" or "Linked #wardrobe_item". They're offered under "Linked" in Compare with, and can be tracked too.
- Year, as a date dimension.
- Properties with many values (songs, teas…) get a ranked "most often" list instead of a pie; click one to filter by it.
- When tracking something with more than 10 values, the most common keep their own color and the rest are counted as "Other".

### Changed
- The month chart is now "… over time"; for spans over three years it shows one column per year.
- "Entries" are now "notes" throughout.
- Your journal dashboard keeps everything from before. New dashboards hide the streak tiles and pick what to compare automatically until you change it.

## [0.0.4] - 2026-10-10

### Added
- Mood colors: Great is green, Good yellow, Okay orange and Bad light red, and they come in that order in every chart and legend.
- Customize: a color picker for each value of what you track (moods, weather, …). Values with a chosen color come first, in that order; "Reset colors" goes back to the automatic ones.

## [0.0.3] - 2026-10-10

### Added
- Customize: drag cards by their grip to reorder them, including into the other column (e.g. a pie in the wide column). Each card also has a button to move it to the other column; the ↑/↓ arrows still work. Settings → Reset dashboard layout puts every card back in its default column and order.

### Changed
- Day of week, Season and Month of year breakdowns are upright columns, like the month chart, instead of horizontal bars. In % mode an "All" column comes first to compare with; click a column to filter by it.

## [0.0.2] - 2026-10-10

### Added
- Choose on the dashboard what it shows, saved and synced:
  - **Track**: any property found in your journal notes (Mood, Energy, Weather, …) or a date dimension.
  - **Compare with**: toggle each property, plus Day of week, Season and Month of year.
  - **Bars**: % of each group or entry counts.
  - **Filters**: click a pie slice, a breakdown bar or a "What goes with…" row to narrow everything to it, or use "Add filter". Filters stack (one value per property); "Search these notes" opens them in Obsidian search.
  - **Customize**: hide any card or summary tile (e.g. the streaks), move cards up and down, and bring hidden ones back from the "Hidden" row.
- Properties are found automatically. Settings → Ignored properties leaves some out (tags, aliases and cssclasses by default); Settings → Reset dashboard layout shows everything again.

### Changed
- The mood and compare-with properties moved from Settings to the dashboard; your 0.0.1 choices carry over.

## [0.0.1] - 2026-10-10

### Added
- Insights dashboard (ribbon smiley, or the "Open dashboard" command), laid out like PennyWallet's Overview, for notes tagged `journal_entry`. It charts the Mood property against Activities, Weather, day of week and season:
  - a summary (entries, current and longest streak, most common mood) and the recent entries (click to open);
  - "What goes with your mood": groups where a mood shows up clearly more often than usual;
  - mood by month;
  - 100% bars of the mood mix per activity, weather, weekday and season, each with an "All entries" row to compare against;
  - pies of how often each value comes up (click a slice to search for those notes).
- Range: 3 months, 6 months, 12 months or all.
- Settings: the tag, the mood property, the properties to compare with (comma-separated) and the date property. Without a date property, a date in the file name or the file creation date is used.
