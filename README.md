# Motheeshwaran | Pentester's Room

An interactive, mobile-first lofi room portfolio built with React, TypeScript, and Tailwind CSS.

## Replacing the Room Video & Poster

1. Place your looping room video (recommended under 8MB, H.264 `.mp4`) at:
   `public/assets/scene.mp4`
2. Place your still fallback / OpenGraph frame at:
   `public/assets/poster.jpg`

If `public/assets/scene.mp4` is not present, the app checks for the attached fallback video, then `/assets/poster.jpg`, and finally falls back to a `#17122b` dusk CSS gradient so it never renders a broken state.

## Updating Links, Photo, Poems, and Copy

All copy, links, and media paths live in `src/content.ts` under `CONTENT`:

- `CONTENT.links`: Update `linkedin`, `github`, `tryhackme`, `hackthebox`, `offsec`, and `ctfDriveFolder`.
- `CONTENT.story.photo.src`: Set a photo path (for example `/assets/me.jpg`) to replace the portrait placeholder.
- `CONTENT.poems.items`: Add `{ title, body }` objects to publish Tamil poems on the Poems panel.
