# Horizon view

A second way to play the Barataria Preserve: one wide pixel landscape along the bottom of the screen, with the information along the top. It uses the same sourced map and the same rules as the main game.

Run `npm start`, then open http://127.0.0.1:4173/horizon.html.

## What it adds

- A full-width landscape to drag across, or see whole with **See the whole preserve**.
- A table of three moments: this season, winter high water, and 30 years from now. Choose a row to see the land at that moment.
- Turn-based seasons. **End spring** (and so on) advances the year; nothing runs on a timer.
- A palette and slow idle motion for each season. **Pause motion** stops it, and it starts paused when the computer asks for reduced motion.
- **Show where I can act** lights the tiles the current role can change.

## Files

All of them are new. No existing file was changed.

- `dist/horizon.html`, `dist/horizon.css`: the page and its layout.
- `dist/horizon.mjs`: the landscape, the controls and the turn of the season.
- `dist/pixel-sprites.mjs`: trees, houses, people and animals, drawn in code.
- `dist/seasons.mjs`: the colors for each season. Edit these to change the palette.
- `dist/fonts/`: the Jersey 15 typeface and its SIL Open Font License.

Rules, terrain and text still come from the existing modules, such as `island-model.mjs`.

## Not there yet

- Progress is not saved; refreshing starts over.
- There is no before-and-after preview of an action. Undo reverses the last one.
- The intro, story and map archive from the main game are not included.
- `npm test` does not cover this page.
