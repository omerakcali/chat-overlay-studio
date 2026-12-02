# Chat Overlay Studio

A browser-based tool for creating animated iMessage-style chat overlays and exporting them with transparency for video editors.

**Live Demo:** https://omerakcali.github.io/chat-overlay-studio/

## Features

- **Scripted Conversations** — Add incoming/outgoing bubbles, typing indicators, live input-field drafting (type, delete, send), and clear-chat cues.
- **Live Stage Preview** — Drag the overlay directly on the canvas to reposition it, load a local reference video with timing offset, scrub the timeline, and preview subtle pop SFX.
- **Customizable Styling** — Switch between Light, Dark, or custom bubble/text colors, and tune opacity, shadows, bubble tails, scale, column width, top fade mask, and pop speed.
- **Video-Ready Exports** — Export a **lossless alpha PNG sequence (`.zip`)** for DaVinci Resolve, After Effects, or Premiere, or a **WebM video** (with transparent, green, blue, or black backgrounds) for tools like CapCut.
- **Flexible Formats** — Presets for `1920×1080` (16:9), `3840×2160` (4K), `1080×1920` (9:16), and `800×1000` at `24 / 25 / 30 / 60 fps`.
- **100% Client-Side** — Zero dependencies and no uploads; everything runs locally in your browser with auto-save and JSON import/export.

## Run Locally

No build step or server required:

1. Clone or download this repository.
2. Open `index.html` in any modern browser.
