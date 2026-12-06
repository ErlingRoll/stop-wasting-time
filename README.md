# Stop wasting time

**Stop wasting time** is a desktop Firefox add-on that gives websites a daily time budget. The toolbar popup shows how much time you have left. Once you reach your limit, the add-on replaces the site's tabs with a countdown to midnight.

![Firefox popup showing the remaining YouTube budget](docs/popup.png)

[See the block screen](docs/block-screen.png)

## Try it in Firefox

You need desktop Firefox 140 or newer and a local copy of this repository. The add-on runs directly from the source files.

1. Open `about:debugging#/runtime/this-firefox` in Firefox.
2. Click **Load Temporary Add-on** and select `manifest.json` in the repository root.
3. Open **Stop wasting time** from Firefox's **Extensions** menu. `youtube.com` is tracked by default.
4. Open **Manage sites** in the popup to add domains or edit timers. When you add a domain, grant Firefox the requested site access.

Firefox removes the temporary add-on when it restarts. A regular installation requires [Mozilla signing](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/).

## Edit timers

- In **Manage sites → Default timer**, enter the daily limit and maximum rollover in minutes, then click **Save default**. New domains and domains using the default share those settings.
- Next to a domain, click **Edit timer** to set its own daily limit and rollover cap. Choose **Use default** to return to the shared settings.
- Changes apply immediately and time already used still counts. Set the rollover cap to zero to start each day with just the daily limit.

[See the timer settings](docs/timers.png)

## How the daily limit works

- The starting default is 60 minutes per day with up to 60 minutes of rollover. A domain and its subdomains share one budget. For example, `www.youtube.com` and `m.youtube.com` both count toward `youtube.com`.
- Time counts while the site is the selected tab in a focused Firefox window or while one of its tabs is playing audible media in the background. Each domain counts once, even if several of its tabs are in use.
- At **00:00 local time**, each domain gets its daily limit plus unused minutes from the previous day, up to its rollover cap. With the starting defaults, using 20 minutes out of 60 leaves 40 to carry forward. The next day starts with 100 minutes.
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

## License

[MIT License](LICENSE) · Copyright (c) 2026 Erling Roll
