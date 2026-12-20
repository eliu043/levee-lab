# Horizon view

The main way to play the Barataria Preserve: one wide pixel landscape along the bottom of the screen, with the information along the top. It uses the same sourced map and the same rules as the earlier game.

Run `npm start`, then open http://127.0.0.1:4173/. (`horizon.html` now forwards there. The earlier axon and plan game is still at `island.html`.)

## What it has

- **An opening.** Choose a role over the live landscape, which lights gold where that role could act. You can set the event seed, or start from the map a previous run left at its spring review. If a run is saved, **Continue** picks it up.
- **The story.** A prologue and your charter when a run begins, then a card at each turn of the season: what happened, the state of the marsh and the families, and what comes next. The spring review compares now with 30 years out and saves the map to the archive.
- A full-width landscape to drag across, or see whole with **See the whole preserve**.
- **Plan view**: the same tiles from above, north at the top. Choose tiles there too.
- **Lenses**: ecology (pick a habitat, the shrimp-to-wading-bird food web, or marsh flood protection), sediment (where the river’s sediment reaches and which marsh edge is starved), and six readings: winter water depth, salt, marsh slowing water, species, homes in winter water, and marsh in 30 years. Each one is painted over the landscape or the plan, with a legend in the corner.
- **The land around the board**: an 8-tile ring of real surroundings (Lake Salvador, the West Bank suburbs and their levees), so every edge of the board can be brought to the middle of the screen. It is scenery only: shaded slightly, with no grid, and no action reaches it. It comes from `scripts/prepare-surroundings.py`, which uses the same sources and rules as the board.
- A table of three moments: this season, winter high water, and 30 years from now. Choose a row to see the land at that moment.
- Turn-based seasons. **End spring** (and so on) advances the year; nothing runs on a timer. Effort refills each season.
- A palette and slow idle motion for each season. **Pause motion** stops it, and it starts paused when the computer asks for reduced motion.
- **Show where I can act** lights the tiles the current role can change.
- **Menu**: journal (indices, families, the season log, export), map archive, field guide, map key and sources, and new run. **Grants** opens the role's grant programme.
- The run is saved in this browser after every action and every season.

## Files

- `dist/index.html`, `dist/horizon.css`: the page and its layout.
- `dist/horizon.mjs`: the landscape, the plan, lenses, the controls and the turn of the season.
- `dist/horizon-panels.mjs`: the opening, story cards, review, journal, archive, grants, field guide and map key.
- `dist/pixel-sprites.mjs`: trees, houses, people and animals, drawn in code.
- `dist/seasons.mjs`: the colors for each season. Edit these to change the palette.
- `dist/fonts/`: the Jersey 15 typeface and its SIL Open Font License.
- `dist/data/preserve-surroundings.json`: the ring of land around the board.

Rules, terrain and text still come from the existing modules: `island-model.mjs`, `narrative.mjs`, `season-dispatch.mjs`, `readings.mjs`, `field-view.mjs` and `event-art.mjs`.

## The year

The three events before the spring review are dealt from the seed: nutria or hyacinth, the data center, and a tropical storm surge or winter high water, in one of three orders (see DESIGN.md, pass 13). The charter card shows the dealt year.

**Show where I can act** has two tiers. Coral marks what this season's event touches: hyacinth mats, nutria pockets, the proposed data center and marked parcels, whether or not your role can act there. Gold marks the other places you can act, and the rest of the land dims. The plan view uses the same tiers, a whole coral tile above the gold squares, and clicking a tile there brings the land's camera to it. Hyacinth mats are drawn on the water (green rosettes with lavender spikes), so they show without the tiers too.

**Funds and effort.** Effort refills every season; funds carry over and come from taxes, the state, grants (Ecologist and Planner), and for the Developer new homes and the data center. The Funds button opens a card that says this, and turns gold while a grant application is open. When an action is greyed out, the tile panel says whether effort or funds is short, and offers the grant when funds are short and an application is open. The purse's funds turn red at 3 or fewer.

Once the parish appoints someone else, the map is locked: the tile panel offers only a new run.

## One self-contained file

`npm run build:single` writes `submission/index.html`: the horizon page with its styles, font (as data), scripts and data inline, about 1.4 MB. It makes no network requests and opens straight from disk.

- The 26 modules are joined in import order, each in its own scope (`scripts/build-single.mjs`). The build stops if it meets an import cycle, or an import or export form it does not handle.
- The two data files sit in inline JSON blocks, and the game's two `fetch` calls are answered from them.
- The field guide's two outside links become plain citations, and the link to the separate Barataria study page is dropped.
- Runs and the map archive still use the browser's own storage (localStorage and IndexedDB). Where a browser blocks storage for local files, the game plays but cannot keep a run.

Rebuild after any change to `dist/`.

## Not there yet

- There is no before-and-after preview of an action. Undo reverses the last one.
- `npm test` does not cover this page.
