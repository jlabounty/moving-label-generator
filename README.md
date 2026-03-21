# Moving Box Label Maker

A fast, mobile-friendly web app for generating thermal printer labels while packing moving boxes. No installation, no account — just open it in a browser and start labeling.

**Live app:** `https://jlabounty.github.io/moving-label-generator/`

---

## Features

- **Two label formats** — 4×6 inch (portrait) or 1″ circular sticker, switchable at any time
- **Room selector** — 11 built-in rooms (Kitchen, Living Room, Master Bedroom, etc.) plus a custom room creator
- **Per-room box counter** — tap + / − to move between box numbers; each room tracks its own count independently
- **Contents field** — type freely or pick from 22 common presets via autocomplete
- **Tags** — toggle FRAGILE, OPEN FIRST, HEAVY, and DO NOT STACK badges onto the label
- **Live preview** — label canvas updates instantly as you change any field
- **Export** — Download as PNG, or tap Share to send directly to the Jadens LabelPrint app (or any app) via the Android native share sheet
- **Persistent state** — room list, counters, contents, and tags all survive closing and reopening the browser tab

---

## Usage

1. Open the app in a browser (Chrome on Android recommended for printing)
2. Select the label format (4×6 or 1″ circle) at the top
3. Choose a room from the dropdown (or add a custom room)
4. The box code (e.g. **K3**) auto-generates from the room abbreviation + current count
5. Tap **+** each time you seal a new box — the count increments per room
6. Type or select the contents
7. Toggle any warning tags as needed
8. Tap **Share** to send the label image directly to the Jadens LabelPrint app, or **Download PNG** to save it to your device

---

## Printing with Jadens LabelPrint (Android)

1. Tap **Share** in the app — select Jadens LabelPrint from the share sheet
2. In the Jadens app, choose your label size (4×6 or 1″ round) and print
3. Alternatively, use **Download PNG** and import the saved image from your gallery into the Jadens app

---

## GitHub Pages Deployment

The app is a static site — no build step required.

1. Push the `main`/`master` branch to GitHub
2. Go to **Settings → Pages**
3. Set Source to **Deploy from a branch**, choose `main`, folder `/root`
4. Save — the app will be live at `https://<username>.github.io/moving-label-generator/`

---

## Project Structure

```
moving-label-generator/
├── index.html   — page structure and markup
├── style.css    — mobile-first responsive styles
└── app.js       — all state, canvas rendering, and UI logic
```

No frameworks, no build tools, no dependencies. Edit any file and push to deploy.

---

## Label Dimensions

| Format | Canvas size | Intended print size |
|--------|-------------|---------------------|
| 4×6 portrait | 812 × 1218 px | 4″ × 6″ at 203 dpi |
| 1″ circle | 300 × 300 px | 1″ diameter |
