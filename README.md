# Joe's Races

## Overview
A zero-dependency web application and Progressive Web App (PWA) showcasing Joe's running archive—250 races (including 242 marathons and ultras) with sortable columns, live search, filters, playlist/video links, and an integrated photo lightbox viewer.

## Live Demo
https://joebee.github.io/Races/

## Features
- **Responsive Views**: Sticky-header table on desktop and expandable race cards on mobile (`<= 768px`).
- **Sorting**: Click any header (`Order`, `Mar. #`, `Race Name`, `Date`, `Finish`) to toggle ascending/descending order with active sort indicators.
- **Filtering & Search**: Live search by race name or year, checkboxes for **Marathons / Ultras** and **Official Entrants** (synced across desktop and mobile), and one-click **Reset**.
- **Photo Lightbox & Links**: Compact photo gallery buttons open an accessible modal viewer with keyboard (`ArrowLeft`/`ArrowRight`, `Shift+Arrow`, `Escape`) and touch-swipe navigation, plus support for multiple playlist, photo album, and video links per race.
- **Offline-Ready PWA**: Installable web manifest, custom Burning Man #242 bib icons, and a network-first Service Worker with runtime image caching.

## Technology Stack
Intentionally built with vanilla web technologies and zero external frameworks or dependencies:
- HTML5
- CSS3
- Vanilla JavaScript
- JSON data storage (`races.json`)

## Project Structure
- `index.html` – Main entry point
- `styles.css` – Responsive desktop & mobile styling
- `script.js` – Data loading, sorting, filtering, and UI rendering
- `races.json` – Race dataset
- `components/imageViewer.*` – Photo lightbox modal component
- `pwa.js`, `service-worker.js`, `manifest.json` – PWA registration, caching, and manifest
- `server.js` – Zero-dependency local Node static server
- `assets/`, `icons/`, `marathonPix/` – Site assets, PWA icons, and race photo archive
- `tools/create-pwa-icons.ps1` – PowerShell script to regenerate PWA icons and `favicon.ico`

## How to Run Locally
Because the app fetches `races.json` and `components/imageViewer.html` over HTTP, run it with the included local server (Node.js >= 12):

```bash
npm start
```

This starts the server at `http://localhost:3000/`.
