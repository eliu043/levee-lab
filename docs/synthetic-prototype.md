# Levee Lab

A buildless browser prototype for a student game about reconnecting a river to its basin. Open `dist/` through any static server (for example `python3 -m http.server 4173 --directory dist`). Run the simulation checks with `npm test`.

## Local development

Keep development and previews local. Do not push or publish without an explicit request.

From this directory, run `npm start` and open http://127.0.0.1:4173. No npm install is needed; the server uses Python 3. Use `npm test` for the simulation checks.

A private hosted copy was created during the initial prototype session. The local files work independently of it. The hosting manifest is retained only as a record of that existing Site.

## A game about tradeoffs

The player can open up to three levee tiles during a 20-year run. One turn is one year. There is no combined ecological score: compare marsh, oyster, shrimp, and alligator habitat against the same landscape without intervention. This avoids suggesting that more land automatically means every species benefits. The three named breach buttons provide keyboard access to representative locations; the mouse can select any levee tile. Selection previews the opening; a separate commitment spends a token.

For a class playtest: ask each player to record a prediction, open one mid-basin breach, advance six years, then compare with the baseline. Reset and try upstream, downstream, and three openings. Ask which habitat benefited, whether the advantage persisted, and what information would change the decision. The map is deterministic, so strategies are comparable.

## Decision and icon update

The playable run now ends at year 20. Playback pauses at years 3, 6, 10, 15 and 20; players may open sites between these checkpoints or keep tokens unused. Waiting advances both basins and never spends a token. These review years are a presentation choice, not new ecological rules.

A preview overlays **additional** freshwater and deposition reach, excluding overlap with existing openings. It counts occupied oyster tiles newly exposed to freshening. A six-year forecast compares this opening with waiting on the current run, with no subsequent interventions; forecasts near year 20 use only the remaining years. This is a deterministic result of the game's rules, not an uncertainty-aware ecological forecast. Previewing and cancelling do not mutate the live simulation.

Native emoji distinguish oysters (🦪), shrimp (🦐), alligators (🐊), marsh (🌾), and breaches (🌊). The Apple Color Emoji font is preferred on iOS/macOS; other systems use their own emoji font. Wildlife markers sample habitat patches (one marker per species per 5×5 patch; 3×3 on the habitat layer). A normal emoji means occupied and suitable; a dashed amber border and small “1” mark the last grace year; a faded crossed marker marks loss during the latest simulated year. These are representative markers, not animal counts. Selected tiles have exact species status in the inspector. Three small lower ticks indicate sediment/mud progress; five upper amber ticks indicate consecutive salt stress.

The update deliberately retains independent sediment supply per breach. This makes it possible to playtest clearer information and paced decisions before changing ecology. Test whether players pause before their second opening; if they do not, consider the shared sediment budget below.

## Explicit rule decisions

- 48 × 30 synthetic tiles; tile sizes have no assigned real-world distance or area.
- Water spreads by shortest connected grid paths, using four orthogonal neighbors. Levees, developed tiles, and the main river block basin paths. Marsh and mud are permeable for this conceptual rule. This is connectivity, not a water-level or discharge calculation.
- Breach channels are freshwater sources. All main-river tiles stay river; breach channels stay water. This avoids sediment closing its own source.
- Freshening reaches 10 steps; sediment reaches 5 steps. These are independent footprints. Distance is recomputed every year, and each tile outside the fresh footprint returns immediately to its original salinity.
- Three consecutive sediment years turn water into mud. Three additional years of sediment access turn mud into marsh. The latter requirement resolves the ambiguity of mud becoming marsh without continued supply. Loss of supply resets that counter; mud remains mud.
- Existing marsh is lost at 3 water neighbors with erosion enabled, or after 5 consecutive salty years. Counters reset after salinity improves. Freshening affects salt stress in that year's turn; erosion reads the previous landscape. New marsh cannot erode until its following year.
- Landscape changes are simultaneous. A newly eroded tile cannot trigger its neighbors' erosion until the following year. Baseline uses the same rules and erosion setting.
- Suitable habitat is occupied immediately, including newly formed habitat. An occupied tile remains counted through its first unsuitable year and disappears at the end of its second. Charts therefore show **occupied habitat tiles with a grace period**, rather than a strict suitability index or animal populations.
- Oysters require brackish basin water, shrimp require basin water with adjacent marsh, alligators require fresh/brackish marsh. The main river is excluded from these basin habitat counts. All suitability failures trigger the same two-year rule, including water changing to mud.
- Erosion is a session setting. Toggling it resets both runs. Breaches may be added during play; CSV records their count at each year's observation. Runs are held in memory; reload starts over.
- Developed land is a permanent barrier. Flooding, property loss, budgets, hydrodynamics, pollution, storms, sea-level rise and sediment conservation are not implemented.

## Should sinking/erosion stay?

Yes, as a switchable background process in this first version. Without any loss process there is little urgency to reconnect the basin. However, the proposed “3 water neighbors” rule models local exposure, not physical subsidence. Call it **background erosion**. The synthetic map has fixed salt categories, so saline marsh often fails together in year 5; that is an artifact of a shared starting counter. Later add varying initial exposure or continuous salinity before trying to tell a geographic story from the results.

A useful next upgrade is a simple sediment budget: allocate a fixed number of deposition credits across connected water each year, weighted by distance. Currently every tile within 5 steps receives sediment independently; adding openings never divides a limited river supply. A seasonal open/close control could then create a meaningful choice between freshwater exposure and land building. Add only one such mechanism at a time and playtest it.

## Geography and data roadmap

Start with the long-term Barataria-inspired experiment here. Treat Bonnet Carré as a separate flood-management scenario with monthly or seasonal turns and short-duration exposure. Annual rules cannot represent a multi-month spillway opening accurately. Do not turn the 1.25-million-cfs figure into an automatic opening rule without modeling what is measured, forecast, and controlled.

For a data-backed version, pick a small study extent and a common projected coordinate system, then aggregate NOAA C-CAP cover into coarse tiles using majority class. Keep water fraction as a second field so narrow channels do not disappear. Crosswalk vegetation classes into **approximate** starting salinity categories, validated with CRMS; vegetation is not a direct salinity measurement. Overlay verified levee lines separately so thin barriers survive raster aggregation. Only then add elevation if the game includes inundation; elevation alone is not a drainage model.

Suggested order: C-CAP cover → vegetation/CRMS salinity → levee overlay → historic land-change comparison. CPRA project dates should be verified before becoming scripted events. HEC-RAS integration is beyond the scope of this prototype.

## Evidence and limits

The qualitative freshwater/sediment/habitat tradeoff is grounded in estuary research. Every radius, delay, categorical species rule and map shape here is a **game assumption**, not a forecast or calibrated habitat model.

- NOAA repository, salinity variations in Barataria: https://repository.library.noaa.gov/view/noaa/57769
- USGS oyster resource zones: https://pubs.usgs.gov/publication/70019788
- USACE historic Bonnet Carré operations: https://www.mvn.usace.army.mil/About/Projects/Mississippi-River/Bonnet-Carre-Spillway-Overview/Historic-Operation-of-Bonnet-Carre/
- NOAA C-CAP: https://coast.noaa.gov/digitalcoast/data/ccapregional.html

## Files

- `dist/model.mjs`: pure simulation, settings, connectivity and habitat rules.
- `dist/app.mjs`: canvas layers, commitment UI, checkpoint playback, baseline chart and CSV.
- `dist/decisions.mjs`: non-mutating breach comparisons and review checkpoints.
- `dist/icons.mjs`: shared native emoji for the interface and canvas.
- `dist/style.css`: responsive interface.
- `tests/model.test.mjs`: timing, barriers, delayed habitat loss, salt stress, erosion and deterministic end-to-end comparison.
- `tests/decisions.test.mjs`: forecast correctness, no preview mutation, overlap, token limits and horizon bounds.

No build or npm dependencies. Optional Google Fonts have system-font fallbacks. No user accounts, external datasets or persistent storage are required by the game.
