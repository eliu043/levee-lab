# Wetland Commons — editable game logic for Miro

These seven Mermaid flowcharts describe the implemented local prototype, reviewed against its source on 12 November 2026. They are separate diagrams so the team can discuss one subsystem without an unreadable all-in-one board.

## Put the diagrams in Miro

1. Unzip the diagram pack.
2. Open your Miro board and drag the seven `.mmd` files onto it. Miro's current Mermaid support converts flowcharts into native editable shapes and connectors.
3. Alternatively, open **Formats → Diagram → Build with code**, then paste the contents of one `.mmd` file. Add each diagram separately.
4. Open a diagram in focus mode to edit its labels, shapes, connections or Mermaid code. Change spacing and direction in the layout controls.
5. For completely free positioning, use **Create copy then switch** to free-form. Keep the Mermaid original: a free-form copy no longer stays synchronized with its Mermaid code.

Use Miro's native Diagram/Mermaid feature. Its older **Mermaid diagrams for Miro (legacy)** app produces an image, which is not the editable result intended here.

Official import and editing instructions: https://help.miro.com/hc/en-us/articles/7004628130962-Create-Mermaid-diagrams

## Suggested board arrangement

Place **01 — Game overview** across the top. Below it, arrange **02 — Player actions**, **03 — Clock and season**, and **04 — Funding and grants** left to right. Put **05 — Marsh and flooding**, **06 — Habitat and food web**, and **07 — Tile transitions** underneath, with the balance cards beside them.

Color legend: pale yellow = a decision; green = landscape/ecology or investment; blue = time/water; purple = a view-only presentation. Decision edges say Yes/No or name the alternative. A dashed link indicates an input or view relationship rather than a step that changes the world.

## What each diagram covers

| File | Discussion it supports |
| --- | --- |
| `01-game-overview.mmd` | How starting, player actions, running time and world feedback fit together |
| `02-player-actions.mmd` | Eligibility, costs, role abilities, grant tracking, immediate impacts and undo |
| `03-clock-and-season.mmd` | Exactly what happens as time passes and in what order seasonal effects resolve |
| `04-funding-and-grants.mmd` | Fast extraction income versus public funding and delayed restoration commitments |
| `05-marsh-and-flooding.mmd` | Why connected marsh helps, why bypasses and severe events can defeat it, and how the comparison works |
| `06-habitat-and-food-web.mmd` | The relationship between habitat counters, shrimp nurseries and potential bird feeding areas |
| `07-tile-transitions.mmd` | Which actions and seasonal rules change one terrain type into another |
| `role-cards.md` | Each role’s charter, ability and central tradeoff |
| `balance-cards.md` | Current values and questions to discuss while balancing the game |

## Important boundaries

- This is the current implementation, not a proposed scientifically calibrated model. Terrain comes from actual Louisiana map windows; elevation, events, ecological timing, funding and thresholds are game assumptions.
- Plan/isometric and the map layers share one world. Rain/extreme previews do not change the actual forecast, clock, resources or saved terrain.
- A marsh tile can be wet and still help buffer land beyond it. Blue protected tiles are a same-event comparison with marsh attenuation disabled, not a promise of real-world safety.
- Species counts are suitable habitat tiles. The shrimp-to-bird rule counts potential feeding areas; predator birth, prey consumption, population size and mortality are not simulated.
- Time and effort recovery stop when paused or the page is hidden. New games start playing; saved games reopen paused. No offline catch-up occurs.
- Editing labels or numbers in Miro changes the design document only. To change gameplay, update the relevant game source and verify it with tests.

## Source traceability

- Setup/actions/season order: `dist/island-model.mjs`, `dist/island-app.mjs`
- Clock and reserve scaling: `dist/simulation-clock.mjs`, `dist/effort-budget.mjs`
- Funding/grants: `dist/economy.mjs`
- Marsh coefficients and strongest-route flood propagation: `dist/marsh-resilience.mjs`
- Suitable habitat and food-web thresholds: `dist/island-model.mjs`, `dist/ecology.mjs`

The pack was prepared locally. It has not been uploaded to, or used to modify, a Miro board.
