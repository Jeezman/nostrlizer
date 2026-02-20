# Nostrlizer

A lightweight, zero-install web app for browsing long-form articles on the Nostr network by hashtag.

## What it does

Nostrlizer fetches [kind:30023](https://github.com/nostr-protocol/nips/blob/master/23.md) long-form article events from Nostr relays based on a hashtag you provide. Articles are displayed as cards with author info, timestamps, and tags — click one to read the full markdown-rendered content in a modal.

## Features

- **Hashtag search** — Enter any hashtag to find up to 21 matching long-form articles
- **Author profiles** — Displays author names and profile pictures from kind:0 events
- **Client-side filtering** — Filter fetched articles by hashtag checkboxes with AND/OR toggle
- **Markdown rendering** — Full article content rendered with images via [marked](https://github.com/markedjs/marked)
- **Clickable tags** — Click hashtags in the article modal to search for that topic
- **Remembers your search** — Last searched hashtag is saved and auto-loaded on return
- **Dark theme** — Purple-accented dark UI, responsive on desktop and mobile

## Relays

Connects to:
- `wss://relay.damus.io`
- `wss://nos.lol`
- `wss://relay.nostr.band`

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v18 or later

### Install and Run

```bash
npm install
npm start
```

The app will be available at [http://localhost:3000](http://localhost:3000).

You can change the port with the `PORT` environment variable:

```bash
PORT=8080 npm start
```

## Tech

- [nostr-tools](https://github.com/nbd-wtf/nostr-tools) via esm.sh — Nostr protocol handling
- [marked](https://github.com/markedjs/marked) via esm.sh — Markdown to HTML
- Vanilla HTML/CSS/JS — no framework, no bundler, no build step
- [Express](https://expressjs.com/) — lightweight static file server
