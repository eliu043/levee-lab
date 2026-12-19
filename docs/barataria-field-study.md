# Levee Lab — Barataria field study

A local browser game about changing connections in Louisiana's Barataria landscape. The current entry page uses real Census water geometry and public USACE infrastructure. Eight **hypothetical** work sites are anchored to named mapped waterways; they are not verified existing spoil banks, approved projects, or construction recommendations.

## Run locally

From `/Users/ericliu/Projects/smt-levee/levee-lab`, run:

```sh
npm start
```

Open http://127.0.0.1:4173. No npm install is needed. Python 3 serves the files; Node runs `npm test`. Keep all work local. Do not push or publish unless explicitly requested.

The original synthetic breach experiment remains at `/synthetic.html`; its model notes are in [docs/synthetic-prototype.md](docs/synthetic-prototype.md). A private hosted copy was created during the first session, before the local-only preference; it is not updated by local work. The hosting manifest records its identity and does not authorize deployment.

## Play the field study

1. Use **Basin overview** to see the wider network and USACE defense lines.
2. Select A–H in the site list or map. Selection opens the **Restoration area**, shows evidence status, and previews up to six years with the project versus waiting on the same current landscape.
3. Spend from eight game credits: an assumed bank gap costs one, a canal fill costs two. Previewing is free. Projects cannot be undone within a run.
4. Advance annually or play to the next review (years 3, 6, 10, 15, 20). Compare against a separately evolving baseline without your interventions.
5. Inspect changes or assumed salinity, try another project, or preserve your remaining credits. Export the yearly results and action log.

**Mapped levees, floodwalls, pumps and gates are context only.** The game does not simulate flood defense removal, inundation, protected property, rainfall drainage or storm surge.

## What is real, and what is assumed?

| Element | Evidence status |
| --- | --- |
| Water outlines and names | Census 2025 TIGER/Line AREAWATER, four parish files, simplified locally |
| Embankments, floodwalls, closure structures and pumps | USACE NLD public service snapshot, November 9, 2026; not a complete inventory or condition survey |
| Site A–H waterway anchors | Actual source polygon vertices, with Census HYDROID shown in the UI |
| Spoil-bank edges, project footprint, eligibility and credit cost | Explicit game assumptions, not surveyed structures |
| Initial marsh, animal habitat and salinity | Illustrative scenario assumptions; all non-water cells in the focus area are treated as wetland |
| Construction and ecological timing | Simplified, uncalibrated rules |
| NPS project map | Historical 2022 reference for restoration types; not the site's current condition |

The 2025 water product is a map vintage, not a uniform 2025 field survey. Sites are selected to explore contrasting connection changes, not to reproduce the NPS construction plan. The NPS September 2024 update reports 12.75 miles of backfilling completed; the 2022 map's proposed works must not be presented as untouched current canals.

## Rules

- The 96×76 focus grid covers longitude −90.280 to −90.015 and latitude 29.715 to 29.895, approximately 26 km east–west by 20 km north–south. Map display uses a local latitude correction; scale bars are approximate. Geographic source coordinates are retained.
- Water cells come from polygon-center inclusion plus source vertices to preserve narrow features. This can widen a narrow canal to one cell. Non-water is **unclassified source land**, assigned marsh only for the habitat experiment. This is not a vegetation or developed-land map.
- Fresh influence enters from mapped water cells at the north edge and upper west edge. Coastal influence enters from mapped water cells at the south edge and lower east edge. These are assumed boundary conditions, not measured salinity stations or Mississippi inlets.
- Shortest exchange-path cost is 0.35 per water-to-water step, 4 across other land interfaces, and 7 when a mud cell is involved. These are game coefficients with no physical units. Assumed spoil-bank edges block exchange until a project gaps them. The project never adds source water or sediment.
- Relative fresh/coastal path cost determines categorical salinity. The raised-coastal scenario changes the coastal coefficient from 1 to 1.4; neither setting is calibrated.
- Backfilling changes a small mapped canal segment from water to mud, slows that corridor, and establishes marsh after three annual turns. Soil is construction fill, not newly delivered river sediment. No sediment-transport model is present.
- Five consecutive salty years turn existing marsh to water; freshening resets the counter. Optional edge erosion removes marsh with at least three water neighbors. Landscape changes use the previous year's terrain simultaneously.
- Oysters occupy brackish water; shrimp occupy water next to marsh; alligators occupy fresh/brackish marsh. Suitable habitat is occupied immediately; existing habitat gets one unsuitable grace year and is lost after the second. These are toy habitat rules, not species population models.
- Committing changes infrastructure/terrain immediately. Its salinity and habitat effects resolve on annual steps. Previews are pure copies; they never change credits, baseline, or live terrain.

A source path changing does not guarantee that a categorical salinity threshold or habitat count changes. The preview reports both path changes and category changes. A backfill or gap can improve some areas and worsen others under these rules.

## Local datasets and reproduction

Raw downloads remain in `data-source/`. The browser reads only cached files in `dist/data/`; there are no live basemap, font, geocoding, or map-token dependencies in the field study.

- `scripts/fetch-public-data.py`: optional explicit network refresh of Census water, NLD snapshots, and the historical NPS image. Recheck map vintages and source status before refreshing. It does not upload or publish.
- `python3 scripts/prepare-geography.py`: rebuild simplified water GeoJSON and scenario grid/sites from the cached Census ZIPs using only Python's standard library. It does not download data.
- `dist/data/provenance.json`: source URLs, retrieval date, limitations and SHA-256 checksums.
- `dist/regional-model.mjs`: pure exchange-path, project, habitat and forecast rules.
- `dist/regional-app.mjs`: maps, project previews, playback, comparison and export.
- `tests/regional.test.mjs`: source anchoring, preview correctness, bank connectivity, fill timing, budgets, end-year and scenario tests.

## Next step toward a data-backed simulation

The first priority is mapped land cover, vegetation/salinity observations, and verified bank/culvert geometry for a smaller study extent. Initial marsh/habitat values currently include unclassified land and should not be interpreted as local inventory totals. Add a real preserve boundary before attributing all eight sites to the park; several are on surrounding waterways. Obtain current project as-builts before labeling any location as an actual removable structure. A hydraulic model is required before representing flood-defense removal or property impacts.

## Sources

- [Census TIGER/Line documentation](https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.html)
- [2025 AREAWATER download directory](https://www2.census.gov/geo/tiger/TIGER2025/AREAWATER/)
- [USACE NLD public services](https://nld.sec.usace.army.mil/data-services/services/)
- [NPS 2022 canal-backfilling announcement and reference map](https://www.nps.gov/jela/learn/news/barataria-preserve-backfilling-canals.htm)
- [NPS September 2024 project update, hosted by CPRA](https://coastal.la.gov/wp-content/uploads/2024/09/JULIE-Can-Bkfl-SAV-SP-prjt-pres-CPRA-Board-20240918-comp222.pdf)
