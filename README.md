# Stop wasting time

**Stop wasting time** is a desktop Firefox add-on that gives websites a daily time budget. The toolbar popup shows how much time you have left. Once you reach your limit, the add-on replaces the site's tabs with a countdown to midnight.

![Firefox popup showing the remaining YouTube budget](docs/popup.png)

[See the block screen](docs/block-screen.png)

## Try it in Firefox

You need desktop Firefox 140 or newer and a local copy of this repository. The add-on runs directly from the source files.

1. Open `about:debugging#/runtime/this-firefox` in Firefox.
2. Click **Load Temporary Add-on** and select `manifest.json` in the repository root.
3. Open **Stop wasting time** from Firefox's **Extensions** menu. `youtube.com` is tracked by default.
4. Use **Manage sites** in the popup to add or remove a domain. When you add one, grant Firefox the requested site access.

Firefox removes the temporary add-on when it restarts. A regular installation requires [Mozilla signing](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/).

## How the daily limit works

- Each tracked domain gets 60 minutes per day. Its subdomains share the budget. For example, `www.youtube.com` and `m.youtube.com` both count toward `youtube.com`.
- Time counts while the site is the selected tab in a focused Firefox window or while one of its tabs is playing audible media in the background. Each domain counts once, even if several of its tabs are in use.
- At **00:00 local time**, each domain gets 60 fresh minutes plus up to 60 unused minutes from the previous day. If you use 20 minutes from a 60-minute budget, you start the next day with 100 minutes. The daily allowance can reach 120 minutes.
- At zero, the add-on redirects open tabs and new visits to the block screen. It shows the time until midnight and offers to reopen the site when time is available again.

The add-on stores domain settings and usage totals in the current Firefox profile. It has no account, sync, or analytics.

## Development

The repository uses plain HTML, CSS, and JavaScript. After editing the source, click **Reload** next to **Stop wasting time** on the Firefox debugging page.

| File | Role |
| --- | --- |
| `manifest.json` | Firefox permissions, toolbar entry, and background scripts |
| `budget.js` | Domain matching, daily limits, and rollover |
| `background.js` | Tab tracking, local storage, and blocking |
| `popup.html`, `sites.html`, `blocked.html` | Toolbar timer, site settings, and block screen |
