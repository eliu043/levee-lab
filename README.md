# Wetland Commons — Levee Lab

The game, **Wetland Commons: A term at Barataria Preserve**, is one four-season term in the Barataria Preserve study window. Choose Ecologist, Resiliency Planner, or Developer, then act on the map and follow the live biodiversity, resiliency, and property value indices.

## Play locally

```sh
cd /Users/ericliu/Projects/smt-levee/levee-lab
npm start
```

Open http://127.0.0.1:4173. No dependency install is needed. The Python 3 preview server versions scripts and styles together and sends fresh files on reload. Node runs `npm test`.

Keep the project local. Do not create, synchronize, push or publish a hosted Site without an explicit request. The hosting manifest records an earlier private Site; it is not deployment authorization.

## Three playable versions

- `/` or `/island.html`: **Wetland Commons**, the current real-location tile game.
- `/barataria.html`: the previous sourced-geography field study. See [its notes](docs/barataria-field-study.md).
- `/synthetic.html`: the original simplified breach experiment. See [its notes](docs/synthetic-prototype.md).

Existing datasets and both previous models remain available. The game now uses real geography and source land-cover classes, but its ecology, salinity, elevation and flooding are uncalibrated game scenarios—not a Barataria prediction.

## Current loop

1. The start screen is the real preserve map, full window. Choose a role and the map previews it: yellow dots mark where that role can act on day one (for the Resiliency Planner, the developed tiles the winter test would flood, over a red wash of the water's reach). The event seed is tucked under the Begin card; it places events on fixed Barataria Preserve terrain.
2. Clear up to eight nutria-affected marsh tiles by summer, review the 12-tile data center in fall, and protect development from winter high water. Spring gives you a window to repair damage before the review.
3. Select a tile to open its color-coded action menu on the map. Each choice shows its cost and opens a preview. Preview an action to compare scores and affected tiles before applying it. Use Show eligible tiles to find where you can act. Seasons last 60 seconds at 1× and can be paused. The Preserve holds 24 effort and recovers one point every five game seconds.
4. A new run opens with a charter briefing. Each season change pauses on a season report: what happened, how the three indices moved, a source note separating sourced data from game settings, and the one next step for your role. The map fills the window; the interface is a few paper cards laid over it (`dist/world.css`): your charter, effort and scores (top left), a five-stop calendar with the clock (top centre), this season's event card (right), map tools (bottom right) and a menu for the journal, archive, field guide, funding and wildlife counts. Messages rise from the bottom and fade. Locating a place zooms the camera to it; drag to pan when zoomed. Presentation lives in `dist/season-dispatch.mjs` and never changes game rules.
5. The marsh is starved. The levees keep river sediment out, so each season some marsh at the open-water edge drowns into open water, and the Gulf surge, which loses height crossing healthy marsh, reaches a little farther. The Resiliency Planner can open one sediment diversion through a levee: it shields and slowly builds marsh within its reach, but opens a gap for high water and costs downstream fisheries 1 local funding a season. The Sediment layer shows starved and fed marsh. The thesis and the rules are in [DESIGN.md](DESIGN.md).
6. Charters look 30 years ahead. Each role's charter is judged on a projection of the map 30 years after the review (land keeps changing by the same rules, the sea rises a little, nothing new is built), not on the map at the review. The charter chip, every action preview and the start screen show the 30-year count; today's count is in the chip's tooltip.
7. Who lives where. Every home holds households by its density class, and fill pushes surge water onto the homes around it. The Developer chooses between scarce, expensive high ground and cheap fill; fill beside town is the only way to reach the charter, and it floods the older low blocks next door. Previews, the tile inspector and the review all name the households affected. See [DESIGN.md](DESIGN.md).
8. The families. Every established home has a named family who remembers being flooded. Some sell straight away, others wait for repairs through winter. Unsold houses go to outside buyers, who rebuild them for newcomers. The Developer can buy those lots cheaply; the Planner can offer buyouts; repairs keep a family. The Planner's charter counts today's households kept safe, not whoever lives there later.
9. Runs inherit. A new run can start from any finished year in the map archive, "As run N left it": the land, fill, damage, diversion and families carry over, and newcomers move into the homes the last run built. Funds, effort, indices and charters reset. A chronicle of every run appears in the briefing and the review.
10. The spring review shows the preserve now and in 30 years side by side, then saves a map snapshot, role charter progress, scores, funds, and tile counts. That ends the term: the map stays to look at but can no longer be changed. *Hand over the preserve* starts the next term from the map exactly as it was left, in any role; *New term* in the menu can start from the preserve today instead. The Map archive also supports manual checkpoints and saves the previous map when a replacement run begins. Sort by any of the three indices, view each map, or export its state as JSON.

The indices use 100 as the source map’s baseline before events. Biodiversity weights suitable bird, alligator, shrimp, dragonfly, and pollinator habitat. Resiliency uses exposure under a fixed winter test and current flood damage. Property value counts undamaged housing and data center tiles in game points. Scores can move above or below 100.

Inspection is free. Invalid actions spend nothing. Undo restores the most recent successful action or proposal decision until a season advances, while preserving elapsed time and passive effort recovery. Grant applications also clear undo. Games reopen paused. The active map and scenario archive are saved in this browser on the local preview origin.

## Real-location terrain and evidence

The source is NOAA C-CAP Regional Land Cover **2021**, raster ID 83 (`conus_2021_ccap_landcover_20241217`), locked explicitly so the service cannot silently choose another year. The 30 m class is sampled at each coarse tile's center, **not** majority-aggregated across its full area. Census 2025 AREAWATER polygons override water at tile centers. USACE embankment and floodwall alignments from the November 9, 2026 local snapshot mark intersecting cells. Original land-cover codes, names, water IDs, and coordinates stay attached to tiles, including after player edits.

- Barataria Preserve window: −90.1876 to −90.0724 longitude, 29.7600 to 29.843333 latitude.
- Lake Cataouatche window: −90.2876 to −90.1724 longitude, 29.8000 to 29.883333 latitude.
- Jean Lafitte window: −90.1676 to −90.0524 longitude, 29.6800 to 29.763333 latitude.

These are study windows around named places, not surveyed park/municipal boundaries. The sources have different vintages and are not a contemporaneous field-condition survey. Small features can be missed or exaggerated at tile scale. A defense crossing an otherwise water/developed mixed cell is retained as context rather than deleting that entire source cell's cover.

Crosswalk: C-CAP 9–11, 13, 16 → forest (including forested wetlands); 14–15, 17–18 → marsh/scrub wetland; 2–4 → developed; 19 → shore (the game's sand symbol); 21–23 → water/aquatic bed. Other vegetated, agricultural, and bare open classes share the open-land symbol. Unclassified data stays unclassified, not invented forest. Developed tiles do **not** identify individual houses or residents. The house symbol and home-related game goals are development proxies. Elevations, tree ages, salinity, source strengths, events, and ecological responses remain game assumptions.

Fictional-world browser saves use the previous storage key and are retained separately. They do not load into the real-location version. New real-place saves use `levee-lab-real-places-v1` with schema version 2.

## Roles and charters

| Role | Charter | Tile actions |
| --- | --- | --- |
| Ecologist | Restore 4 marsh tiles | Restore marsh, clear up to 3 connected invasive tiles, or protect a forest parcel from scheduled housing |
| Resiliency Planner | Protect 3 initially exposed developed tiles in the fixed winter test | Build, repair or remove levees, or retrofit low homes and repair damaged development |
| Developer | Finish with 4 new undamaged homes | Build a raised home or repair damaged development |

When playing as Ecologist, a simulated developer schedules up to two forest conversions each season. You can preview the impact and protect individual parcels.

Every role can compare the proposed data center’s environmental and score effects. The Ecologist sees an independently approved project and can work around its footprint. The Resiliency Planner can approve the standard design, require raised pads, or withhold a permit. The Developer can commit 12 effort to construction for 24 project funds or withdraw. Raised pads reduce the project’s exposure while converting the same habitat. Project funds go to the Developer’s budget.

Effort is proportional to the task at map scale. Parcel protection and invasive clearing cost 2 effort per tile. Marsh planting and levee repair cost 3. Home retrofit or repair costs 5. Sediment placement and levee removal cost 6. New levees and data center repairs cost 7. Raised homes cost 8. Permit decisions cost 2–5 effort. Existing real-place saves remain playable and can be archived. New scenarios all begin at Barataria Preserve.

The staged goals and habitat feedback draw on *Terra Nil*, where restoration progresses through habitat creation and wildlife return. Barataria uses its own seasonal events, role decisions, and development tradeoffs. [Terra Nil gameplay overview](https://store.steampowered.com/app/1593030/Terra_Nil/)

## Symbolic map language

The game has one map view, **Designed** (`dist/designed-view.mjs`): the sourced tiles drawn as composed shapes on one 8-pixel art grid. Corners round off and textures run across tiles, but every tile center keeps its sourced type. Levees follow adjacent defense cells as connected ridges. Silt shows as small brown dots and salinity as square markers on water. Terrain stays quiet; three accents carry the game: yellow for you (selection, eligible tiles, your last action, your next step), red for threats (flood risk, nutria, hyacinth, damage, planned housing, the data center) and teal for protection. The interface uses the same three meanings. The earlier plan and isometric renderers (`plan-view.mjs`, `isometric-view.mjs`) and their sprite atlas remain in the folder with their tests but are no longer used by the game.

The interface uses a restrained printed-atlas palette and typography informed by Passonneau & Wurman's 1966 *Urban Atlas* and the user's reference. It does not copy map artwork or Animal Crossing assets. The map-selection interaction takes inspiration from Animal Crossing, but selectable landscapes now retain real geographic geometry rather than generated outlet patterns.

## What is modeled

- A 36×30 grid sampled from a fixed real map window, with roughly 309 m cells. Four seasons make one term, and each season stands for several years of change. Geographic proportions are approximately preserved; coastlines and narrow features remain coarse representations.
- Fresh and coastal game influence enter through assumed northernmost/southernmost mapped-water cells. These are not measured sources, river inlets, or observed local salinity. Connected water paths determine categorical game salinity; digging never creates a new source.
- Moisture reaches up to two grid steps from water, blocked by levees. This is a simple adjacency rule, not soil or groundwater physics.
- The forecast event sets an invented water level in game units. Flooding spreads from water connected to a source onto lower adjacent terrain. Levees block that spread. Disconnected ponds do not automatically flood the island.
- On the Preserve, high water is a surge from the coastal (southern) source cells. It loses a little height per open-water tile, more per land tile, and most per healthy, connected marsh tile; levees block it. The generated islands keep the older rule. Rates are uncalibrated game units.
- Sediment reaches marsh only from a diversion, spreading up to 16 steps through water, marsh and mud but never across a levee. Starved marsh beside open water drowns with a 7% chance per season (deterministic per seed); new marsh holds for three seasons. A season stands for several years of change. See [DESIGN.md](DESIGN.md).
- Levees have three condition points. High-water events wear them after the event; failure opens a path for following seasons. Homes damaged by flooding need repair before generating income. A developer's raised foundation is above the current event levels.
- Mature trees tolerate brief flooding in this game. Young planted trees may be lost in high-water conditions.
- Placed sediment becomes mud; mud becomes marsh after three non-salty seasons. Fresh river water beside marsh accumulates silt for six seasons and can become mud, potentially narrowing a channel. Six salty seasons turn marsh back into mud in the Barataria scenario. These are gameplay timings and categorical assumptions.
- New undamaged homes generate up to four funds per season in total. Community support prevents a permanent resource softlock, while time exposes the island to consequences.
- Hyacinth events introduce a patch in fresh river water. Existing patches can spread to adjacent freshwater tiles. Hyacinth blocks fishing and usable aquatic habitat until cleared; salinization removes it. Nutria outbreaks can affect eight marsh tiles. Remaining infested tiles are grazed into mud when the event resolves. These effects, probabilities and event frequencies are invented for the game.
- Wildlife statistics count suitable habitat tiles, not population. Some icons are proxies (the butterfly glyph for dragonflies; a stylized rodent for nutria). No animal movement, breeding, mortality, dissolved-oxygen model, real flood damage, or calibrated environmental forecasting is claimed.
- Plants do **not** automatically convert salty water to freshwater. The sheet's pothos/desalination idea is not implemented; adding it would require an explicit fantasy rule or a substantially different ecological model.

## Files and checks

- `dist/island-model.mjs`: `createPlaceWorld` imports sourced terrain, then adds explicit game conditions, actions, goals, flooding and events. The older procedural factory remains only for legacy tests; the current UI cannot select fictional maps.
- `dist/data/playable-places.json`: NOAA/Census/NLD-derived terrain, per-cell class codes and coordinates, bounding boxes, crosswalk, dates and limitations.
- `scripts/prepare-playable-places.py`: read-only NOAA sampling and deterministic combination with cached Census/NLD geography.
- `tests/real-places.test.mjs`: terrain/source identity, seed and role invariance, geographic bounds, and preserving source data during interventions.
- `dist/island-app.mjs`: selection screen, canvas atlas, contextual actions, undo, browser save and export.
- `dist/island.css`: responsive atlas interface.
- `tests/island.test.mjs`: map determinism, action costs, source conservation, cooldowns, harvest limits, event habitat, flooding barriers, growth timing, repair and repeated seasons.

Run `npm test`. The suite includes the two previous versions as well. Browser checks cover tile selection by keyboard, contextual actions, seasonal decisions, invasive clearing, and restoring saved progress.
