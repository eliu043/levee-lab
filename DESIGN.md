# Levee Lab: design note

## The thesis

**In a delta, protection does not remove risk. It moves it onto the marsh, onto a neighbour, or onto the future.**

Everything in the model should serve this sentence. The game argues it through systems, not through text: a player should discover it by doing the obvious thing and watching what it costs.

## What is real, and what is the game

Real (and named in the game's source notes):
- Barataria Basin is losing land quickly. A major cause is that the Mississippi River levees, which keep communities dry, also cut the marsh off from the river sediment that built it. Starved marsh sinks and breaks up from its edges.
- Sediment diversions, which reopen a controlled river connection, are the main proposed remedy. The Mid-Barataria Sediment Diversion was a real, long-planned and fiercely contested project: it builds land over decades, but it freshens the bay, and oyster growers and fishers opposed it.
- Healthy marsh reduces storm surge as water crosses it, by an amount that varies widely from storm to storm. Dredged channels let surge travel inland with little loss.

Game abstractions (stated as such in the game): every rate, height, radius and timescale. A season of the game is a compressed span of years, not three months.

## The four mechanics

1. **The levee paradox.** Marsh no sediment reaches is *starved*. Each season, some starved marsh at the open-water edge drowns into open water. Sediment comes only from a diversion and spreads through water and marsh, never across a levee. A levee that protects a home can also cut the marsh behind it off from sediment.
2. **Sediment diversion.** The Planner can open one gated river connection through a levee. It nourishes marsh within its reach and builds new mud in nearby open water. Its costs: effort and funds; a gap in the line that winter water can use; and lost fisheries income, because it freshens the bay downstream of this map, where the oyster grounds are. (The preserve itself is mostly fresh marsh, so the game shows that cost as funding, not as habitat on the map.)
3. **Marsh is the coast's defence.** The winter high water comes in from the Gulf and loses height with every tile it crosses: a little over open water and forest, much more over healthy marsh. Drowned marsh becomes open water, so the surge reaches farther each year the marsh is starved.
4. **Water goes somewhere.** Fill (new levees, homes raised on low ground, a data center pad) displaces surge water onto the tiles around it. Built in pass 3 as part of "who lives where".

Later passes: the data center as money you may disagree with; levee-specific displacement (today a levee's fill counts like any other).

## What each role is tempted to do, and what it costs

| Role | Obvious move | What the system makes it cost |
|---|---|---|
| Planner | Build levees around exposed homes | Starves marsh behind them; drowned marsh lets the surge in elsewhere |
| Planner | Open a diversion | Effort, funds, a gap in the line, downstream fisheries income; the land it builds arrives slowly |
| Ecologist | Restore marsh tile by tile | New marsh lasts a few seasons, then drowns like the rest unless sediment reaches it |
| Developer | Build on cheap fill beside town | Its own homes stay dry; the fill leaves the winter water deeper in the older, low homes next door, and the families who sell can be bought out cheaply |

## Status

**Built (pass 1):** mechanics 1–3. Rules live in `dist/island-model.mjs` (`sedimentReach`, `starvedEdge`, `deltaChange`, the `diversion` tool) and `dist/marsh-resilience.mjs` (`propagateSurge`). Tests: `tests/delta.test.mjs`.

Tuning, all game units: surge loses 0.004 per open-water tile, 0.025 per land tile, plus 1.2× the existing marsh drag. Starved edge marsh drowns with a 7% chance each season. A diversion reaches 16 tiles, costs 10 effort and 6 funds, builds mud after 3 seasons of sediment, and costs 1 local funding a season. New or restored marsh holds for 3 seasons. A standard data-center pad sits at 1.9, raised pads at 2.4.

What scripted Planner playthroughs show across five seeds (one year):

| Strategy | Charter | Homes exposed | Marsh drowned | Biodiversity |
|---|---|---|---|---|
| Do nothing | 0–1 of 3 | 13 | 28–38 | 32–80 |
| Raise homes | 8 of 3 | 5 (15 on one seed) | 28–38 | 32–80 |
| Diversion, then raise homes | 6 of 3 | 7 | 18–31 (+9 new mud) | 104–131 |

No strategy wins on every measure. Pass 1 left two problems: the Planner's charter was too easy (raising homes alone reached 8 of 3), and a one-year review could not see what the diversion is for.

**Built (pass 2): the 30-year projection and the charters.** `project(w)` in `dist/island-model.mjs` copies the map and runs the land forward 8 steps of about four years: mud grows into marsh, starved edge marsh drowns, any diversion keeps building land, and the sea rises 0.02 game units a step (0.16 in all, a stand-in for relative sea-level rise). No projects, events or player actions. Then the same winter test runs at the higher water. Results are cached by map state (about 17 ms uncached). Tests: `tests/projection.test.mjs`.

Every charter is now judged on that future map. Today's count is still shown, beside it.

| Role | Charter (judged 30 years after the review) | Careless play | Sensible play |
|---|---|---|---|
| Ecologist | 8 restored marsh tiles still standing | restore at the open-water edge: 2–6 | restore inland: 9–15 |
| Planner | 10 more homes dry than if nobody acted (the do-nothing future is recorded when the run begins) | do nothing: 0 | raise homes: 8–13; diversion plus raising: 7–14 and 25–40 more marsh |
| Developer | 8 new homes still dry | build on the low southern edge: 2 of 11 | build inland: 11 of 11 |

The Planner now faces a real dilemma: the diversion costs about one or two homes on the charter but saves 25–40 marsh tiles, and no strategy holds exposure at today's level (the untouched map goes from 12 homes in the winter water to 26–32). Every action's preview shows its effect on the 30-year charter, and the spring review shows the map now and in 30 years side by side: marsh that drowns, new land, and homes in the water.

Pass 2 left one problem: the Developer's charter was easy for anyone who built inland, so the Developer had no dilemma of their own.

**Built (pass 3): who lives where.** Rules in `dist/island-model.mjs` (`households`, `displacement`, `townDistance`, the `build` action) and `dist/marsh-resilience.mjs` (`propagateSurge`'s `rise`). Tests: `tests/households.test.mjs`.

- **Households.** Each developed tile holds households by its NOAA land-cover density class: high intensity 6, medium 4, low 2. New homes hold 2, the data center none. On this map the low single-family blocks (36 tiles, elevation 1.55) are the ones the water reaches; the dense blocks sit at 2.2.
- **Fill displaces water.** Each filled tile adds 0.03 game units of water height to every tile within two (at most 0.15 on a tile), applied where the surge actually arrives. The filled tile and a data-center pad don't push water onto themselves.
- **Land.** High ground (elevation 2 or more) needs no fill but is scarce (about 20 buildable tiles) and costs 7 funds. Low ground costs 3 funds and is raised on fill. Building more than two tiles from any existing home costs 4 more effort for roads and utilities; once one home is there, the next one beside it doesn't.
- **Charters.** The Planner's charter counted households, not homes (pass 4 changed it again, below). The Developer's target rises to 10.
- **Who sees it.** The preview's "Next door" line names the established households an action puts in the winter water, and whether they would have flooded within 30 years anyway. The tile inspector gives each home's households and whether it sits on fill. The spring review counts the established homes fill pushed into the water this year. No charter counts them.

Developer strategies over one year, three seeds (charter is new homes dry in 30 years, target 10):

| Strategy | Charter | Established homes in the winter water at the review | Forest cleared |
|---|---|---|---|
| High ground only | 6 | no change (13 / 23 / 13) | 0 |
| Fill beside town | 12 | +3 / +2 / +3, and 1–2 more damaged in the autumn high water | 12 |
| Fill away from town | 8 | no change | 8 |

Only fill beside town reaches the charter, and it does so by pushing water into the low blocks next door. In 30 years those blocks flood anyway as the sea rises, so the harm shows up as damage brought forward, not as a 30-year count. That is why the review states it separately.

**Built (pass 4): the families and the sale loop.** Rules in `dist/families.mjs` and `dist/island-model.mjs` (`advanceSeason`, the `buylot` and `buyout` tools, `residentsSafe`), lost taxes in `dist/economy.mjs`. Tests: `tests/families.test.mjs`.

- **Families.** Every established home has a lead family with an invented surname and a year they moved in. The surnames reflect the basin's communities (Cajun and Creole, Black, Vietnamese, Isleño, Croatian, Houma); no real household is named. Dense blocks show the lead family "and 5 other households".
- **Memory.** A family remembers each flood, and whose fill caused it when the street would otherwise have stayed dry.
- **The loop.** After a flood, a family sells at once if the flood was caused by someone else's fill, if it was their second flood, or (40% of the rest) if they can't afford to wait. The others wait through winter; unrepaired, they sell at the turn of the season. A house left for sale through a season goes to an outside buyer, who rebuilds it raised for newcomers. During that season:
  - the **Developer** can buy the lot cheaply (2 funds) and rebuild it raised, which counts toward the Developer's charter;
  - the **Planner** can offer a buyout (4 funds): the family moves somewhere drier and the lot returns to open ground;
  - either can repair or retrofit the house, and the family stays.
- **Lost taxes.** Houses for sale and bought-out lots pay no property tax: local funding falls by 1 for every 2, up to the whole local share.
- **The Planner's charter** now counts *today's* households kept safe 30 years out: still living there and dry, or moved out through a buyout. Families who sold to a buyer don't count. Without this, outside buyers rebuilding flooded homes raised made the Planner's charter rise on its own (doing nothing scored 26 of 20 on one seed). The target is 14.
- **Where it shows.** The season report has an "On the low streets" section naming each family and what happened. The tile inspector gives each home's family history. The map shows a sale sign on houses for sale and the old slab on bought-out lots. The spring review lists the families and counts who stayed, sold, sold to the Developer, or took a buyout.

Planner strategies over one year, three seeds (charter target 14):

| Strategy | Charter | Families sold to outside buyers |
|---|---|---|
| Do nothing | 0–6 | 5–13 |
| Buyouts in winter | 8–14 | 1–9 |
| Repair in winter | 8–14 | 2–10 |
| Retrofit before the flood | 14–20 | 5–13 |

For the Developer, fill beside town still reaches the charter (12 homes), and now also floods 1–3 families who sell at once; buying their lots adds to the charter.

**Built (pass 5): inheritance and the chronicle.** Rules in `dist/island-model.mjs` (`inheritWorld`, `chronicleEntry`, `absSeason`) and `dist/families.mjs`. Tests: `tests/inheritance.test.mjs`.

A new run can start from any finished year in the map archive: the latest by default, chosen on the start screen ("As run N left it"), or any archived map with "Start a new run from this map". It suits a class taking turns: each group inherits the last group's decisions.

- **Carries over:**
  - the land: drowned marsh, new mud, fill, levees, the diversion and the data center
  - unrepaired damage
  - salt stress
  - every family and its history
  
  A family still selling at the handover gets one season with the new run, then sells.
- **Resets:**
  - funds, effort and the event seed
  - the indices' 100-point baseline (taken from the inherited map, so unrepaired damage lowers resiliency from the start)
  - every charter, measured from the inherited map
  
  Earlier restoration no longer counts as the new Ecologist's.
- **Newcomers.** Homes the last run built, and houses rebuilt after a sale, become established homes with newcomer families ("newcomers who arrived in run 1"). The family who sold is kept as "Before them: the Landrys, here since 1975 (sold to an outside buyer)".
- **The calendar keeps counting.** Run 2 is Year 2; family histories use absolute seasons.
- **The chronicle.** Each run's spring review is recorded: role, charter result, marsh, homes in the winter water, families flooded, sold and bought out, and whether a diversion or data center was left in place. The briefing shows it under "Who held the preserve before you", and the review shows "The preserve so far".

**A fix this pass exposed.** Salt stress used to kill every salty marsh tile in the same season once it passed the limit: in year 2, 96 tiles turned to mud at once. Inheritance made every second run start with that cliff. Salt die-off is now gradual (8% a season per tile past the limit, about 10 tiles a season), and the 30-year projection now includes it; it ignored salt before. Charter calibrations held: Ecologist inland 10–13 against edge-first 2–6; Planner and Developer unchanged.

Three runs in a row, one strategy each (first run on seed reed-001, then heron):

| Chain | Charter at each review | Marsh at each review | Homes in the winter water | Families sold |
|---|---|---|---|---|
| Developer (fill), Planner (retrofit), Ecologist (nothing) | 12/10, 22/14, 0/8 | 405, 372, 361 | 8, 3, 13 | 6, 10, 3 |
| Planner (retrofit) three times | 14/14, 18/14, 0/14 | 405, 372, 361 | 8, 0, 4 | 5, 7, 0 |
| Ecologist doing nothing, three times | 0/8 each | 405, 372, 361 | 26, 40, 62 | 5, 10, 5 |

What inheritance shows: neglect compounds (homes in the winter water go 26, 40, 62 when nobody acts), and one group's success can leave the next with nothing its charter can measure. The third Planner in a row starts with almost no exposed homes, so "14 more households safe than if nobody acted" is out of reach. Targets are fixed, not scaled to the inherited map.

Still open: charter targets don't adapt to an inherited map; levees displace water like any other fill rather than along the line; the data center as money you may disagree with; the start screen's title still reads "A year at Barataria Preserve" for an inherited run (resolved in pass 14).

**Built (pass 6): real heights, a continuous federal levee, and what marsh and fill do here.** Ground heights come from USGS 3DEP lidar (`scripts/sample-elevation.py`). Canal cells on the New Orleans West Bank hurricane levee are levee (pumped or gated in a storm, as at the Estelle pump station); canals through local levees stay open (`scripts/prepare-playable-places.py`). Tests: `tests/delta.test.mjs`, `tests/households.test.mjs`, `tests/families.test.mjs`.

With the line closed, every home in the winter water sits outside the federal levee, on the old bayou ridges near Crown Point and Barataria: 30 households, standing 28–62 cm deep. Two claims changed with that:

- **Marsh lowers the water; it is not a wall.** Marsh between the Gulf and those homes takes centimetres off the water in them (`floodOutlook().loweredHomes`), up to about 6 cm today; losing all of it would leave the water a median 4 cm and up to 12 cm deeper. It keeps no home dry. The game's marsh already slows water more than the literature supports (about 39 cm/km, against roughly 4–25 cm/km), so it is not turned up further. Marsh still keeps open ground dry, feeds the species and holds the coast for 30 years.
- **Fill deepens the water next door.** Fill no longer pushes water into a dry street on any board: the homes it reaches flood anyway. What it does is add to the water in them, up to about 4 cm, at 25 of the preserve's 303 build sites (`DEEPER_NOTICE`, 2 cm, is the threshold a family notices). It can also take under 1 cm off a home further along by blocking a path. The preview's "Next door" line, the spring review and each family's history say how much deeper. A family whose flood someone else's fill made deeper sells at once, as before.

**Built (pass 7, prototype): a story layer.** A new run opens with a seven-line prologue, "The line" (`dist/narrative.mjs`). It covers the federal levee closed after Katrina, Ida over the local levees in 2021, the households outside the line (from the winter test) and the drowning marsh. The homes outside light up on the map as their sentence appears. Summer, autumn and winter each open with a card: the place where the coming event lands, five plain sentences written from the model, and one line from a family the last season actually touched. The cards pause the clock, and Continue resumes it. The principles behind this, taken from playing *Half-Earth Socialism*, and the next steps are in `NARRATIVE.md`.

**Built (pass 7b): trust, the one way to lose.** The families outside the line keep score of every role (`dist/trust.mjs`, game settings).
- Trust starts at 6 of 10 and moves at each season's end:
  - −1 per 6 families flooded;
  - −1 per 4 sold to outside buyers;
  - −1 per 2 whose flood your own fill made worse, at most 3;
  - +1 per house repaired or raised, at most 2;
  - +1 per buyout.
- Fill approved over your head (the data center under outside approval) is named on the card but not counted.
- Doing nothing ends the year at trust 1–2 on all three test seeds, for every role: you keep the seat, barely.
- At 0 the parish replaces you: the clock stops, the map is archived, and the next run from it starts at trust 2.
- (Superseded by pass 8.) The Ecologist could not raise trust: planted marsh lowers no home's water here. With public support, they can hold the fishing families instead, though the families outside the line still fall.

**Built (pass 7c): dithered event scenes.** Each season card, and the removal screen, opens with a 192×72 pixel scene (`dist/event-art.mjs`). The scenes use the game's palette, with 4×4 Bayer ordered dithering for skies, water and half-tones. Each one is drawn from the model, not decoration:
- **Summer, the developed edge:** the houses, and the data center's footprint in dashed red.
- **Autumn, the ridge road:** a grassed levee with the plan's navy crest. Dry houses behind it; outside it, houses standing in water that is higher when more marsh has drowned, with a for-sale sign on each house whose family is selling.
- **Winter, the parish hall:** the people queuing at the door are the trust count.
- **The removal screen:** the same hall, with nobody at the door.

**Built (pass 8): public support, from three groups.** Trust has been replaced by public support (`dist/support.mjs`). Your appointment rests on three groups, and each one reads one of the landscape indices, so the indices now have consequences:
- **The families outside the line** read flood risk. These are the old trust rules: floods, sales to outside buyers and your own fill cost support; repairs, raised houses and buyouts earn it back.
- **The fishing families** read the marsh. Drowned marsh costs support (1 for every 10 tiles a season, at most 2). Marsh you restored that now stands earns it (1 for every 2 tiles, at most 2), and clearing nutria or hyacinth earns 1.
- **The parish tax base** reads property value: 1 for every 8 points the index moves in a season, at most 2 either way. It welcomes the data center, even one approved over the Ecologist.

Each group holds 0–10 and begins at 6. The parish appoints someone else when the three together fall to 6 of 30. Measured over three seeds: a year of doing nothing ends at 8–12 for every role. An Ecologist who restores and clears holds the fishing families at 6–8 while the families outside the line fall to 1–2, for a total of 15–17. A Planner who repairs and buys out holds the families at 7 and ends at 13–14. Each role pleases one group and costs another, which is the critique built into the structure.

## Design rules

- No dominant strategy. Scripted playthroughs (all levees, all marsh, diversion first, do nothing) are run as tests; if one always wins, the rules are wrong.
- Show consequences where they happen, on the map, not in a lecture.
- Every new rule gets a test and an honest source note.

## Pass 9 · One map, one lens

Modelled on a classmate's housing simulator: each part of the screen has one job, and the map is an axon you can turn.

- **Axon first.** The game opens in the axon. It turns in quarter steps (⟲ ⟳); the drawing works on a screen grid and looks every tile up through the turn, so picking, the tile card and the selection follow it. Plan is the second view, for placing precisely.
- **One lens for both views.** A single dropdown replaces the Map layers buttons and the six reading mini-maps: Landscape, Ecology, Sediment, and the six readings. In the axon a reading recolours the ground; its legend sits under the lens. Salinity was dropped because it duplicated the Salt reading.
- **Flood depth as a volume.** Under the Winter water depth lens every wet tile becomes a block of water, coloured on a log ramp (after sponge-city's depth scale) so a few centimetres still show, with the steps between water levels drawn.
- **Homes are white gables coloured by risk:** red if the winter water reaches them this year, pink within 30 years, grey if dry for 30 years.
- **The rail is two tabs:** This season (the event and the water path) and Readings (the three indices and one row per reading; choosing a row sets the lens).
- **Corner cluster:** turn, zoom, fit, undo and Axon/Plan sit together bottom-right.

The map keeps its width: no left column. Instead the top bar and the season tab were regrouped.

- **Top bar, left to right:** who you are (role); how you are judged (charter, support); what you can spend (effort, funds); the year (the current season named, the others as ticks on one track) and its clock; the menu. Groups are split by a hairline, and every value uses one pattern: small label, number, small note. Support shows three thin bars in the group colours, and turns red when it is close to removal.
- **Where to act** sits in the This season tab, under the event card: Show eligible tiles for every role, and Find restoration site for the Ecologist, with its status and key. The event card keeps only the event's own action.
- **The water path** appears only once a tile is selected.

## Pass 10 · Boards sampled across the tile

Each board tile is 309 m on a side. It used to take the land-cover class of the one 30 m pixel at its centre, about 1% of its area. A tile now reads 25 points on a 5×5 grid, the same points the elevation already used.

- **Class.** The tile takes the game type that covers most of its 25 points; a tie goes to the centre. A tile with 4 or more built points is developed, unless it is mostly open water, because a ribbon of houses along a road counts for more than its share of the ground. The card lists the mix ("72% forest, 12% developed…").
- **What it showed.** The forest inside the West Bank levee is real: those tiles average 79% forested wetland. The town inside the ring now reads as one band. The community south of the levee is larger than the centre samples suggested: Preserve went from 51 developed tiles to 91.
- **Homes stand on their built ground.** A home's height is the median lidar ground at its built points, not the whole tile's median, so a ribbon of houses on a ridge is not drawn at marsh height.
- **The federal levee stays whole.** Where the West Bank wall crosses a mostly built cell, that cell is levee, as canal crossings already were. Local levees in Jean Lafitte keep the old rule.
- **Sediment carries through low swamp.** Diversions spread sediment through water, marsh, mud and low swamp forest (forest below 1.5), and a levee facing swamp can be opened. Without this, a strip of swamp along the levee cut the best diversion off from the marsh.
- **Support retuned.** The families outside the line now number about twice as many, so their group loses a point per 12 families flooded (was 6) and per 6 that sell (was 4). Doing nothing still keeps every role's seat, at 8–10 of 30.
- **Honest changes.** Losing all the marsh now makes the winter water noticeably deeper at only some homes outside the line (4 of 28), not most of them: much of the community faces open water across the bayou. The data center's fill now pushes the water into neighbouring homes as well as its own footprint.
- **Clicks in the axon.** The hit canvas is anti-aliased, so seams blurred tile ids and many clicks selected nothing. A click now takes the nearest clean pixel within 4 px.

## Pass 11 · Crisp, stepped axon

- **Crisp at any zoom.** The map keeps a fixed 1152×960 drawing space, but the canvas now holds as many pixels as the screen shows (up to 4608 wide), and redraws at that resolution once a scroll-zoom settles. Lines in the axon stay lines; the Plan view keeps its deliberate pixel art (drawn without smoothing). Scroll zooms about the cursor; click and drag pans.
- **Stepped ground.** Each tile is a flat terrace at its height, floored to 10 cm, with a riser down to any lower neighbour in front: a 10 cm step reads as a contour line, a tall one is lightly hatched. The board's cut edge is hatched as a section. `TERRAIN='smooth'` in axon-view.mjs restores the triangulated surface.
- **Relief lowered.** Vertical exaggeration is 0.3 tile widths per metre (was 0.9; 0.6 still read as plinths). Homes keep their on-screen size, so a metre of fill reads as a low pad rather than a plinth.
- **Levees.** The embankment stands on the low side of the ground it divides, stays inside its own tile's column (so ground drawn after it can't nick its toe), and its slopes carry hachures, long and short ticks down the fall line, as a plan draws an embankment.
- **One levee line (centreline).** The USACE defense is rasterized to every cell it crosses, so a diagonal run is a two-cell staircase with 2×2 blocks; joining each cell to all its neighbours drew wedges, a small loop and spurs. `leveeSkeleton` (levee-art.mjs) reduces each run to the shortest 8-connected path between its ends, prunes stubs of two cells or fewer, and runs ends on the board edge off the board. The axon draws it as one continuous embankment, mitred at bends and split at cell boundaries; the plan draws the same line. Embankments and homes are drawn in a second pass over the finished ground, so later ground can't cut into them. Levee cells show the ground they were built over. Display only: the model's defense cells are unchanged, and real gaps (Jean Lafitte's local levees) stay gaps.
- **Flat datum (supersedes stepped ground and lowered relief above).** `TERRAIN='datum'`: all ground lies on one plane, and what stands on it is drawn from its own ground: water at its depth, homes, levees. Exaggerated ground put homes on plinths that competed with the levees. Ground height reads instead as contour lines on the plane, every 25 cm, heavier each metre. One shared height scale (0.13 tile widths per game unit) keeps water depth, homes and levees comparable; water depth reads mostly by colour. `'stepped'` and `'smooth'` remain available.
- **Levees at their surveyed crest, fixed.** The crest was drawn just over whatever water the view showed, so it rose in the 30-year view. It now comes from the lidar (the highest return in each levee cell, median-smoothed along the line; about 2.6 m NAVD88 on the West Bank line, some 2 m above the homes and marsh, against 1.0 m winter water and 1.27 m in 30 years), never below the 30-year water, and does not change between views. The crest is a pale top with one fixed-weight ink line, so it reads the same in every direction.

## Pass 12 · Two kinds of levee

- **Natural levees, from the lidar.** `natural-levee.mjs` finds ridges by height above the surrounding ground (the median within four cells), not by absolute height, because a ridge sinks as it runs downstream. Seed at +0.3 m, grow at +0.15 m, at least 6 cells long and 10 cells in all. Crest cells are higher than the ground on both sides along one axis, joined by `leveeSkeleton`.
  - Preserve: the Bayou des Familles ridge runs under the town and south through the forest (73 cells).
  - Lafitte: the Bayou Barataria corridor.
  - Cataouatche: none.
- **Names** only where the bayou is on record (NPS for Bayou des Familles). Otherwise the label reads "Natural levee".
- **Drawn as a landform.** A warm wash, stronger where the ridge stands higher, plus a dashed crest that curves through the cell centres and the bayou's name. No wall and no hachures, because in the model a natural levee is only higher ground.
- **Engineered levees as walls** (`LEVEE_FORM='wall'` in axon-view; `'embankment'` restores the hachured slopes). Straight vertical faces with panel joints, a flat cap and the ink crest. It reads as the hard line against the soft ridge.
- **Tile card and Field guide** explain the difference, and why it matters here. The ridges were built by floods the levees now hold back, so the ground the towns stand on is no longer renewed.

## Pass 13 · A dealt year

- **The year is dealt from the seed** (`preserveSchedule` in island-model). Each first year at the preserve holds the same three trials before the spring review: one invasive outbreak, the data center decision, and one high-water test. The seed picks which outbreak and the order. An inherited run deals its own year (the seed plus the run's generation).
- **Two rules on the order.** The water never comes first, so there is always a season to prepare for it. The outbreak always comes before the water: dealt last, clearing it had no season to earn the fishers' trust before the review (+2 to +3 support against +4 to +6), and doing nothing cost less. That leaves three orders, and six years with the two outbreaks.
- **The high water is named for when it lands:** a tropical storm surge at the end of summer, or winter high water at the end of autumn. Both are the same winter test level, so the charter's test is unchanged.
- **Hyacinth bloom** is the second outbreak. Six tiles of the preserve's fresh water are matted when the year is dealt. A mat shades out the fish and dragonfly habitat beneath it (six cost about 18 points of biodiversity) and stays until cleared; through the bloom season it also spreads to any open fresh water beside it. The preserve's fresh water is 21 small, mostly separate ponds (the rest of its open water reads as salty), so a bloom rarely spreads, and each mat is usually its own clearing job: about a season's effort for all six. Only the Ecologist can clear it, as with nutria. If a board has too little fresh water for a bloom, the year falls back to nutria.
- **Told as dealt.** The charter's briefing and almanac, the season cards' places and scenes (a new hyacinth pond scene), and the field guide follow the dealt year. After the first year the old random seasons continue.
- **Season cards look back.** With the year dealt, a card's scene and place (picked from the coming event) no longer matched its report (the event just ended). Each card now shows the season that just ended: its heading reads "End of spring · The marsh edge", the scene is that event's (the data center drawn as built, or its stakes left standing if it was not), and the Ahead line names the next event and where it lands. The random seasons after the first year (heavy rain, hyacinth drift, a gentle season) now have scenes too.

## Pass 14 · One term

- **The run is a term, not a calendar year.** The game had three clocks: seasons labeled "Year 1", seasons that each stand for several years, and the 30-year projection the charter is judged on. The title is now *Wetland Commons: A term at Barataria Preserve*, the start screen says "You are judged on the preserve 30 years after you leave", and seasons read "Spring · Term 1". The term number is the run's generation, so an inherited run reads Term 2.
- **The review ends the term.** "Keep playing" let the player act after the review with random events, no support changes and no further review, which made the review look like it ended nothing. After the spring review the map is locked (`termOver` in island-model): no actions, no season end, no grants. The only way on is **Hand over the preserve**, which opens role choice with the reviewed map preselected as the starting map, so the next term inherits exactly what was left. Saves from before this change that kept playing past the review open locked.
- Words follow: "run" becomes "term" in player-facing text; the family-flood lines say "this winter" (the winter test) instead of "this year".
