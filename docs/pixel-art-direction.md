# Wetland Commons: two views, one world

The plan and isometric views read the same sourced terrain and live game state, and now use the same pixel-art object atlas in both projections. Switching views does not regenerate, advance, save a new game, or modify a tile. North is up in plan and upper-right in isometric. Artwork is symbolic at the approximately 309-metre cell scale; it is not surveyed buildings, individual trees, animal populations, or measured terrain relief.

## Reference and process

[Isometric NYC](https://cannoneyed.com/projects/isometric-nyc) describes grounding illustration in real geometry, establishing a consistent visual style, and manually correcting seams, water and trees. Here a reusable object atlas is layered onto the sourced tile grid. Water and shoreline are drawn directly from current game tile classifications, so interventions are immediately visible. There is no generated replacement geography or fine-tuned model.

Art direction: moss, sage, warm cream, muted terracotta, blue-green water; upper-left light; 2:1 isometric terrain; nearest-neighbor object drawing and integer pixel terrain marks. Forest and development sprites represent patches. Occasional egret illustrations indicate suitable habitat, not observed birds. Young trees, raised cottages, damaged levees, hyacinth and nutria reflect explicit game state.

## Local assets

- `dist/assets/wetland-pixels/wetland-atlas.png`: generated transparent source atlas, 1448 × 1086, twelve assets in a 4 × 3 grid. Kept unchanged.
- `dist/assets/wetland-pixels/vegetation-atlas.png`: companion vegetation sheet, 1774 × 887, four cypress and four marsh silhouettes.
- `dist/assets/wetland-pixels/vegetation.json`: companion source rectangles.
- `dist/assets/wetland-pixels/atlas.json`: source rectangles around the meaningful alpha content of each sprite. Browser drawing uses nearest-neighbor scaling.
- `dist/isometric-view.mjs`: pure projection, reverse-depth tile picking, terrain and sprite rendering. The shallow cutaway and visual lifts are presentation conventions, never a DEM.

Generation used the built-in image generation tool. Final prompt:

```text
Use case: stylized-concept
Asset type: production game sprite atlas, transparent PNG, exactly 4 columns by 3 rows of equal size cells, image aspect ratio 4:3.
Primary request: A beautiful cohesive hand-crafted pixel-art sprite sheet for an isometric Louisiana coastal wetlands ecological game. Twelve isolated objects with generous transparent spacing. Each object fits wholly in its own cell, same visual scale and same isometric 2:1 orthographic perspective, lit from upper left. All objects rest with feet/base at 80 percent down their cell. No terrain diamonds or scenery backdrops; only objects and small tightly fitting pixel contact shadows.
Read order left-to-right:
row1: mature bald cypress tree with layered irregular foliage and a warm brown flared trunk; young small cypress sapling; lush marsh tuft of slender reeds with a few cattail heads; modest Louisiana cottage with pale clapboard walls, muted terracotta pitched roof, tiny blue window and wooden porch.
row2: same cottage raised on visible wooden stilts; low grassy earthen levee segment running left-to-right on screen diagonal northeast to southwest, cream gravel crest, green slopes, compact footprint; damaged version of same levee with a small bare brown notch; floating water hyacinth patch with rounded green leaves and three violet flower spikes.
row3: small brown nutria in side three-quarter view with long thin tail; slender white egret with dark legs and warm yellow beak; three small ochre mud hummocks with sparse shoots; small cluster of pale sandbank stones and shell fragments.
Style: premium intricate restrained pixel art, reminiscent of a lovingly made 1990s isometric environmental strategy game, clearly stair-stepped edges, readable intentional pixel clusters, no smoothing, no blur, no painterly strokes, no gradient. Subtle texture within flat clusters. Moss green, olive, pale sage, warm cream, chestnut, muted rust, soft purple; deep blue-green shadows. Warm and quiet coastal ecology, not neon/cartoon. Trees should be varied and natural, not triangular conifers. Exact same palette and pixel scale across entire sheet. Each cell is equal sized, centered asset, no overlap, no labels, no frames, no text, genuinely transparent empty background.
```

## Companion vegetation prompt

The second built-in generation used the first atlas as a palette/subject reference. The selected output adds four more distinct cypress silhouettes and four low marsh clusters.

```text
Create a companion vegetation sprite atlas matching the supplied wetlands atlas palette, upper-left lighting and 2:1 isometric perspective. Transparent PNG, exactly four columns by two rows of equal square cells; aspect ratio 2:1. Eight isolated plant sprites, generous transparent spacing, no terrain tiles, no labels, no borders, no background scenery. Preserve a coherent restrained Louisiana wetlands aesthetic.
Top row: four DISTINCT mature bald cypress tree silhouettes: 1 a broad asymmetric canopy with flared trunk and Spanish moss, 2 a taller narrow cypress with a slightly leaning trunk, 3 a forked cypress with two separated rounded foliage masses, 4 an older sparse cypress with visible warm brown trunk and drooping moss. Natural trees, never triangular conifers.
Bottom row: four DISTINCT low wetland plant clusters: 1 short sparse marsh grasses, 2 dense low reeds with two cattail heads, 3 a few thin reeds with open transparent spaces between stems, 4 a broad sedge tussock, warm olive with pale tips. Marsh plants much shorter than trees.
CRITICAL pixel art construction: Design each sprite as if it were a real 48-by-48 pixel game sprite, enlarged with nearest-neighbor for delivery. Deliberate large readable solid pixel clusters, bold silhouette, limited roughly 12-color palette, sparse clean highlights, clear stepped edges. Do not fill with tiny one-pixel noise, dithering or photographic texture. Do not produce high-resolution illustration disguised as pixel art. These must remain readable when displayed only 32 pixels tall. Transparent background and modest tightly-fitting blue-green contact shadow. Shared palette olive, moss, muted sage, warm chestnut and pale cream. The supplied atlas is color and subject reference; simplify the pixel clusters for much better readability at small game scale.
```

## Review criteria

Keep coastlines fixed to source cells; check repeated forest/shore edges, sprite overlap, warm lighting and consistent scale. Keep salt and flood overlays readable. Test clicks at all tile centers, empty corners and raised levees, in addition to visual browser checks. At Fit scale the view prioritizes the overall landscape; 2×/3× zoom reveals the artwork. Plan remains available for north-up analysis. A fixed viewport dashboard keeps landscape metrics, habitat counts, actions and their immediate impacts visible together.

## Connected levees

Levee segments now follow neighboring live defense cells in both plan and isometric views. Connected ridges replace the fixed-angle levee sprite on the map, joining at tile boundaries and turning at bends. The generated levee sprite remains in the reference atlas/key. Context lines through mixed water/developed cells follow the same connection logic without changing flood blocking. These are coarse grid alignments, not survey-accurate centerlines.
