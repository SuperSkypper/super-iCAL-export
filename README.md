# 📅 Super iCAL Export

[![Release](https://img.shields.io/github/v/release/SuperSkypper/super-iCAL-export)](https://github.com/SuperSkypper/super-iCAL-export/releases/latest)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Min App Version](https://img.shields.io/badge/obsidian-1.4.10%2B-7c3aed)](https://obsidian.md)

An Obsidian plugin that generates one or more `.ics` calendar files from frontmatter date properties in your vault.

It is designed for workflows where notes represent media releases, shows, deadlines, or events, and each selected date property becomes an iCalendar feed that can be published elsewhere — for example on a GitHub Gist — and subscribed to from Google Calendar, Apple Calendar, or Outlook.

> This project is a fork of the [Obsidian sample plugin](https://github.com/obsidianmd/obsidian-sample-plugin), which provided the project scaffolding, build tooling, and CI. All features listed below are specific to Super iCAL Export.

## ✨ Features

**🗓️ Multiple calendars & export**
- Create multiple calendar tabs, each exporting a separate `.ics` file.
- Pick a frontmatter date property with autocomplete.
- Pick an output folder with folder autocomplete and choose the output file name per calendar.
- Export manually with **Update now** or schedule automatic updates per calendar.

**🔄 Sync & event identity**
- Preserves stable event identity with `iCAL-Event-ID` in note frontmatter, preventing duplicate events across updates.
- Automatically resolves duplicate `iCAL-Event-ID` values by keeping the older note's ID and assigning a fresh one to the newer note.
- Optionally hides `iCAL-Event-ID` from Obsidian's properties UI.

**📱 Obsidian integration**
- Adds `obsidian://open` links so calendar entries jump straight back to the source note.
- Displays update progress in the status bar.
- Works on both desktop and mobile.

## 📦 Installation

### Manual

1. Download `manifest.json`, `main.js`, and `styles.css` from the [latest release](https://github.com/SuperSkypper/super-iCAL-export/releases/latest).
2. Create the folder `<Vault>/.obsidian/plugins/super-ical-export/`.
3. Copy the three files into that folder.
4. Reload Obsidian and enable **Super iCAL Export** under **Settings → Community plugins**.

Requires Obsidian **1.4.10** or later. Works on desktop and mobile.

## ⚙️ How it works

### Calendar settings

Each calendar tab has its own settings:

- **Calendar name**
- **Choose date property**
- **Choose folder location**
- **Choose file name**
- **Update interval**
- **Update now**

When a calendar updates, Super iCAL Export lists the Markdown notes in your vault so matching notes can be exported from any folder. It reads the selected date property from Obsidian's local metadata cache. Notes with a valid value become calendar events.

If a note does not have an `iCAL-Event-ID`, the plugin creates one:

```yaml
iCAL-Event-ID: 7ffnbq06j8g9bt78lr0jgidiq8
```

That ID is used as the event `UID`, so repeated exports update the same event instead of creating duplicates. If two exported notes share the same `iCAL-Event-ID`, the older note keeps it and the newer note receives a fresh one on the next update.

### Date values

Date-only values become all-day events:

```yaml
Release Date: 2026-05-31
```

Date/time values become timed events with a default duration of one hour:

```yaml
Release Date: 2026-05-31T14:00:00
```

Empty or invalid dates are skipped. An existing `iCAL-Event-ID` is kept so the same event identity can be reused if the date is filled in later.

### Publishing the feed

One simple publishing flow is:

1. Generate the `.ics` file with Super iCAL Export.
2. Put the generated file in a public GitHub Gist.
3. Copy the raw Gist URL.
4. In your calendar app, add a calendar **From URL**.

For stable syncing, keep the same Gist file and raw URL, and replace the file contents whenever the plugin regenerates the `.ics`. Any static host works the same way, such as Cloudflare Pages, Netlify, or a raw GitHub URL.

## 🛠️ Development

```bash
npm install
npm run dev       # watch build
npm run build     # type-check and bundle to main.js
npm run lint
```

Copy `manifest.json`, `main.js`, and `styles.css` to `<Vault>/.obsidian/plugins/super-ical-export/`, then reload Obsidian and enable **Super iCAL Export**.

### Releasing

Releases are created automatically when a version tag is pushed. Keep `versions.json` in sync with the `manifest.json` version, add a `# Changelog - vX.Y.Z` section to `CHANGELOG.md`, then push the tag (matching `manifest.json` exactly, with no `v` prefix):

```bash
git push origin 0.0.3
```

## 💬 Support

- [GitHub Issues](https://github.com/SuperSkypper/super-iCAL-export/issues) — bug reports and feature requests
- [Ko-fi](https://ko-fi.com/superskypper)
- [X / Twitter](https://x.com/SuperSkypper)

## 📄 License

MIT — see [LICENSE](LICENSE).

## ✍️ Note from the author

I am not a programmer and I use AI to help build this plugin. I created Super iCAL Export because I needed a way to turn dated notes in Obsidian into subscribable calendars for my own workflow, and I decided to share it in case it helps other people too.
