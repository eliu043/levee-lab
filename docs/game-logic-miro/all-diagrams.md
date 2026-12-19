# Wetland Commons — game logic diagrams

Miro-editable source files are in this folder. See README.md for import instructions. Each diagram below is a separate board section.

## 01 Game Overview

```mermaid
flowchart TB
  START(["Start or return to Wetland Commons"]) --> SAVE{"Resume a saved run?"}
  SAVE -->|Yes| RESUME["Restore landscape, role, resources and clock<br/>Open paused; no offline catch-up"]
  SAVE -->|No| SETUP["Choose real location, role and event seed<br/>Geography stays fixed; events vary"]
  SETUP --> NEW["Start with 24 funds and 24 effort<br/>1080 tiles; new run begins playing"]
  RESUME --> DASH["Shared dashboard<br/>Map, resources, habitat, forecast and action feedback"]
  NEW --> DASH
  DASH --> ACT["PLAYER ACTIONS<br/>Inspect, plant, build, remove, harvest or repair"]
  DASH --> RUN["CLOCK CONTROLS<br/>Play or pause; choose 1x, 2x or 4x"]
  DASH --> GRANT["OPTIONAL GRANTS<br/>Choose a funded commitment"]
  ACT --> VALID{"Eligible tile, enough resources<br/>and ability ready if needed?"}
  VALID -->|No| REJECT["Explain why; spend nothing"]
  REJECT --> DASH
  VALID -->|Yes| APPLY["Spend resources; change tiles<br/>Track grant work; allow latest-action undo"]
  APPLY --> WORLD["Recalculate water connections, salinity<br/>flood exposure, marsh buffering and habitat"]
  GRANT --> FUNDS["Grant advance now<br/>Completion review after four seasons"]
  FUNDS --> FEEDBACK
  RUN --> TICK{"Clock running and page active?"}
  TICK -->|No| PLAN["Plan freely; time and recovery stop"]
  PLAN --> DASH
  TICK -->|Yes| RECOVER["Restore effort over time<br/>+1 per 5 game seconds, capped at 24"]
  RECOVER --> BOUNDARY{"60 game seconds elapsed?"}
  BOUNDARY -->|Not yet| DASH
  BOUNDARY -->|Yes| SEASON["Resolve the forecast event and seasonal changes<br/>Pay local, annual and earned grant funding"]
  SEASON --> WORLD
  WORLD --> FEEDBACK["Update metrics, role progress, journal<br/>and next forecast; autosave"]
  FEEDBACK --> GOAL{"Role charter achieved?"}
  GOAL -->|Yes| MILESTONE["Celebrate a milestone<br/>Keep playing; no hard game-over"]
  GOAL -->|Not yet| DASH
  MILESTONE --> DASH
  DASH -.-> VIEWS["VIEW ONLY<br/>Plan or isometric; landscape, salinity or ecology<br/>Stress previews never change the saved world"]
  classDef choice fill:#f4e8cc,stroke:#ad874d,color:#283c34
  classDef nature fill:#e0ead6,stroke:#648653,color:#283c34
  classDef time fill:#dcebef,stroke:#638b9d,color:#283c34
  classDef view fill:#ece9f1,stroke:#8c7b9c,color:#283c34
  class SAVE,VALID,GOAL,BOUNDARY,TICK choice
  class WORLD,SETUP,MILESTONE nature
  class RUN,RECOVER,SEASON time
  class VIEWS view
```

## 02 Player Actions

```mermaid
flowchart TB
  TOOL["Choose a tool and click a tile<br/>The same action works in both map views"] --> INSPECT{"Inspection only?"}
  INSPECT -->|Yes| INFO["Show conditions, habitat and source data<br/>No resource cost or world change"]
  INSPECT -->|No| ABILITY{"Using the role ability?"}
  ABILITY -->|Yes| READY{"Cooldown finished<br/>and center tile eligible?"}
  READY -->|No| FAIL["Explain the restriction<br/>Spend nothing"]
  READY -->|Yes| TARGETS["Select the center and eligible adjacent tiles<br/>Up to 3 total; developer builds 1 raised home"]
  ABILITY -->|No| TILE{"Chosen tile fits the tool?"}
  TILE -->|No| FAIL
  TILE -->|Yes| RESOURCES
  TARGETS --> RESOURCES{"Enough effort and funds?"}
  RESOURCES -->|No| WAIT["Wait for recovery or public funding<br/>Fish, harvest or cut mature timber for income"]
  RESOURCES -->|Yes| SNAPSHOT["Keep the previous world for one-step undo"]
  SNAPSHOT --> SPEND["Deduct effort and funds<br/>Apply the selected tile change"]
  SPEND --> EXAMPLES["Examples<br/>Timber: 0.5 effort, gain 3 funds, lose forest<br/>Plant tree or marsh: 1 effort and 2 funds<br/>Repair: restore home or levee condition"]
  EXAMPLES --> TRACK["Record distinct work for an active grant<br/>Ability use starts a 3-season cooldown"]
  TRACK --> RECOMPUTE["Refresh water, habitat, flood forecast<br/>and marsh-buffered development"]
  RECOMPUTE --> SHOW["Show immediate resource and habitat changes<br/>Save the run and return control to the player"]
  SHOW --> UNDO{"Undo before the next season<br/>or a new grant application?"}
  UNDO -->|Yes| RESTORE["Restore the action's tiles and resource changes<br/>Keep elapsed clock time and effort recovery"]
  RESTORE --> RECOMPUTE
  UNDO -->|No| KEEP["Keep the consequences and continue"]
  INFO --> KEEP
  FAIL --> KEEP
  WAIT --> KEEP
  classDef choice fill:#f4e8cc,stroke:#ad874d,color:#283c34
  classDef change fill:#e0ead6,stroke:#648653,color:#283c34
  class INSPECT,ABILITY,READY,TILE,RESOURCES,UNDO choice
  class SPEND,TRACK,RECOMPUTE,RESTORE change
```

## 03 Clock And Season

```mermaid
flowchart TB
  CLOCK["Play is active<br/>Speed multiplies game time: 1x, 2x or 4x"] --> ACTIVE{"Page visible, game open<br/>and no reference dialog open?"}
  ACTIVE -->|No| PAUSE["Pause simulation<br/>No time passage or effort recovery"]
  ACTIVE -->|Yes| TIME["Accumulate game time"]
  TIME --> EFFORT["Every 5 game seconds<br/>Restore 1 effort, up to 24"]
  EFFORT --> END{"60 game seconds reached?"}
  END -->|No| TIME
  END -->|Yes| EVENT["Advance the season<br/>Resolve the event that was already forecast"]
  EVENT --> WATER["Calculate water connectivity and salinity<br/>Propagate flooding with levees and marsh buffering"]
  WATER --> INVASIVES["Process existing invasive patches<br/>Hyacinth spread and nutria grazing"]
  INVASIVES --> ARRIVAL["Apply a new invasive arrival if forecast<br/>New patches do not recursively spread this season"]
  ARRIVAL --> DAMAGE["Damage newly flooded development<br/>Wear water-adjacent levees in high water"]
  DAMAGE --> FAILURE["Levee failure opens a path for later events<br/>It does not retroactively rerun this flood"]
  FAILURE --> GROWTH["Process tile changes<br/>Mud: 3 non-salty seasons to marsh<br/>Fresh channel sediment: 6 seasons to mud<br/>Marsh: 4 consecutive salty seasons to mud"]
  GROWTH --> PLANTS["Age trees; young flooded trees may fail<br/>Gardens mature after 2 suitable seasons"]
  PLANTS --> CHARTER["Update the engineer's safe-season progress"]
  CHARTER --> INCOME["New undamaged development earns income<br/>Up to 4 funds per season in total"]
  INCOME --> FUND["Pay local funding: +3 each season<br/>Pay state allocation: +12 each spring<br/>Review due grants and award earned completion funds"]
  FUND --> FORECAST["Journal the outcome and roll the next forecast"]
  FORECAST --> FEEDBACK["Clear action undo<br/>Recalculate previews, habitat and role progress<br/>Update the dashboard and autosave"]
  FEEDBACK --> CLOCK
  PAUSE -->|Player resumes| CLOCK
  classDef choice fill:#f4e8cc,stroke:#ad874d,color:#283c34
  classDef time fill:#dcebef,stroke:#638b9d,color:#283c34
  classDef nature fill:#e0ead6,stroke:#648653,color:#283c34
  class ACTIVE,END choice
  class CLOCK,TIME,EFFORT,FUND time
  class WATER,INVASIVES,ARRIVAL,GROWTH,PLANTS nature
```

## 04 Funding And Grants

```mermaid
flowchart TB
  ECONOMY["Ways to fund interventions"] --> PUBLIC["PUBLIC FUNDING<br/>Local: +3 every season<br/>State: +12 every spring"]
  ECONOMY --> EARNED["EARNED INCOME<br/>Timber: gain 3 funds; lose forest and habitat<br/>Fishing and gardens: gain 2 funds per catch or crop unit<br/>New undamaged homes: up to 4 funds per season"]
  ECONOMY --> OFFER{"No active grant and<br/>this year's application unused?"}
  OFFER -->|No| WAIT["Finish the current grant<br/>or wait for next year's application"]
  OFFER -->|Yes| CHOOSE["Choose one commitment<br/>Community grove, wetland restoration or flood resilience"]
  CHOOSE --> ADVANCE["Receive 6 advance funds immediately<br/>No effort cost; clear the action undo"]
  ADVANCE --> WORK["Complete work after application<br/>Track distinct project tiles"]
  WORK --> TYPES["Grove: plant trees<br/>Wetland: plant marsh<br/>Resilience: build or repair levees"]
  TYPES --> HOLD["Keep qualifying tiles through the review<br/>Grove trees must be at least 3 seasons old"]
  HOLD --> REVIEW{"4 seasons after application:<br/>at least 3 qualifying tiles remain?"}
  REVIEW -->|Yes| PAY["Receive 8 completion funds"]
  REVIEW -->|No| MISS["No completion payment<br/>Keep the 6-fund advance; no debt or clawback"]
  PAY --> CLOSE["Close the grant and record the result"]
  MISS --> CLOSE
  CLOSE --> OFFER
  PUBLIC --> BUDGET["Funds pay for planting, construction<br/>maintenance and invasive removal"]
  EARNED --> BUDGET
  PAY --> BUDGET
  ADVANCE --> BUDGET
  classDef choice fill:#f4e8cc,stroke:#ad874d,color:#283c34
  classDef money fill:#e0ead6,stroke:#648653,color:#283c34
  class OFFER,REVIEW choice
  class PUBLIC,ADVANCE,PAY,BUDGET money
```

## 05 Marsh And Flooding

```mermaid
flowchart TB
  EVENT["Forecast or preview event strength<br/>Use the same terrain and levees"] --> SOURCES["Find water connected to assumed<br/>freshwater or coastal boundary sources"]
  SOURCES --> PATHS["Explore overland flood routes<br/>Connected open water retains full event strength"]
  PATHS --> MORE{"Unprocessed flood routes remain?"}
  MORE -->|No| RESULT["Derive exposed tiles<br/>Flooded development can take damage"]
  MORE -->|Yes| LEVEE{"Levee blocks this route?"}
  LEVEE -->|Yes| BLOCK["Stop this route"]
  LEVEE -->|No| HEIGHT{"Arriving water exceeds<br/>the next tile's elevation?"}
  HEIGHT -->|No| DRY["Tile stays dry on this route"]
  HEIGHT -->|Yes| WET["Tile floods; continue exploring"]
  WET --> MARSH{"Water crosses marsh?"}
  MARSH -->|No| SAME["Continue without vegetation attenuation"]
  MARSH -->|Yes| PATCH["Measure connected patch and vegetation condition<br/>Larger healthy patches provide stronger buffering"]
  PATCH --> CONDITION["Grazing and accumulated game stress<br/>reduce the vegetation contribution"]
  CONDITION --> REDUCE["Reduce outgoing flood strength<br/>Total reduction is capped"]
  SAME --> COMPARE
  REDUCE --> COMPARE["Keep the strongest arriving route<br/>A bypass can override the marsh-buffered route"]
  COMPARE --> PATHS
  BLOCK --> PATHS
  DRY --> PATHS
  RESULT --> COUNTERFACTUAL["Run a second comparison with marsh buffering OFF<br/>Keep event, terrain and levees identical"]
  COUNTERFACTUAL --> BENEFIT["Tiles flooded only without buffering<br/>are marked as marsh-buffered"]
  BENEFIT --> DISPLAY["Ecology layer: teal marsh; blue P buffered tiles<br/>Forecast reports buffered development"]
  DISPLAY --> LIMITS["Severe events can overwhelm buffering<br/>Marsh itself can be wet while protecting inland land"]
  classDef choice fill:#f4e8cc,stroke:#ad874d,color:#283c34
  classDef marsh fill:#e0ead6,stroke:#648653,color:#283c34
  classDef flood fill:#dcebef,stroke:#638b9d,color:#283c34
  class LEVEE,HEIGHT,MARSH,MORE choice
  class PATCH,CONDITION,REDUCE,BENEFIT marsh
  class SOURCES,PATHS,WET,COMPARE flood
```

## 06 Habitat And Food Web

```mermaid
flowchart TB
  WORLD["Current tile types, salinity, water connections<br/>gardens and invasive patches"] --> MASKS["Calculate species habitat eligibility<br/>Use the same rules for map highlights and counters"]
  MASKS --> NINE["Nine suitable-habitat counters<br/>Oyster, shrimp, alligator, bird, crab<br/>raccoon, water beetle, dragonfly, pollinator"]
  MASKS --> SHRIMP["Shrimp nursery tile<br/>Non-sea water; no hyacinth<br/>Touches marsh and fits fishing habitat"]
  MASKS --> CANDIDATE{"Candidate is marsh<br/>without nutria?"}
  CANDIDATE -->|No| NO["No supported feeding area at this tile"]
  CANDIDATE -->|Yes| SEARCH["Search up to 2 orthogonal steps through water<br/>Levees and intervening land block the route"]
  SHRIMP -.->|Nursery tile set| SEARCH
  SEARCH --> THRESHOLD{"At least 3 reachable<br/>shrimp nursery tiles?"}
  THRESHOLD -->|Yes| FEED["Potential wading-bird feeding area supported"]
  THRESHOLD -->|No| NO
  FEED --> VISUAL["Show gold feeding markers and selected-tile explanation<br/>Display feeding-area count separately"]
  NO --> CHANGE["Player actions, growth or invasive spread<br/>can change eligibility"]
  VISUAL --> CHANGE
  CHANGE --> WORLD
  NINE --> HABITAT["Counts represent suitable tiles<br/>not individual animals or breeding success"]
  VISUAL --> HABITAT
  HABITAT --> LIMIT["No predator population growth, prey consumption<br/>reproduction or mortality model is implemented"]
  classDef choice fill:#f4e8cc,stroke:#ad874d,color:#283c34
  classDef nature fill:#e0ead6,stroke:#648653,color:#283c34
  classDef support fill:#f0dfb6,stroke:#ad874d,color:#283c34
  class CANDIDATE,THRESHOLD choice
  class WORLD,MASKS,SHRIMP nature
  class FEED,VISUAL support
```

## 07 Tile Transitions

```mermaid
flowchart LR
  WATER["Water"] -->|Place sediment| MUD["Mud"]
  WATER -->|Eligible fresh channel accumulates 6 sediment seasons| MUD
  MUD -->|Mud age reaches 3 non-salty seasons| MARSH["Marsh"]
  MUD -->|Plant marsh| MARSH
  MEADOW["Open land"] -->|Plant marsh beside water| MARSH
  MARSH -->|4 consecutive salty game seasons| MUD
  MARSH -->|Nutria grazing succeeds| MUD
  MARSH -->|Plant tree when dry| FOREST["Forest"]
  MEADOW -->|Plant tree when dry| FOREST
  FOREST -->|Harvest mature timber; gain 3 funds| MEADOW
  FOREST -->|A young tree fails in high water| MEADOW
  MEADOW -->|Dig beside water| WATER
  MUD -->|Dig beside water| WATER
  SHORE["Shore"] -->|Dig beside water| WATER
  LAND["Eligible open land, marsh, shore or mud<br/>Beside water or an existing levee"] -->|Build levee| LEVEE["Levee"]
  LEVEE -->|Repair a worn segment| LEVEE
  LEVEE -->|High-water wear reduces condition to zero| MUD
  LEVEE -->|Player removes segment| RESTORE["Restore recorded underlying land cover<br/>or the legacy mud/open-land fallback"]
  BUILD["Dry open land, shore or forest<br/>Without a garden"] -->|Build home| HOME["Developed"]
  HOME -->|Flooded and not previously damaged| DAMAGED["Developed + damaged flag"]
  DAMAGED -->|Repair home| HOME
  MEADOW -->|Plant on fresh, dry ground| GARDEN["Open land + garden flag"]
  GARDEN -->|2 suitable seasons; then harvest| GARDEN
  MARSH -.-> SERVICE["Marsh is habitat and flood-buffering infrastructure<br/>Its benefit depends on patch health and flood routes"]
  WATER -.-> OVERLAYS["Salinity, sediment and hyacinth are conditions<br/>They are not separate terrain types"]
  classDef nature fill:#e0ead6,stroke:#648653,color:#283c34
  classDef water fill:#dcebef,stroke:#638b9d,color:#283c34
  classDef built fill:#ebe9dc,stroke:#8c927a,color:#283c34
  class MARSH,FOREST,MEADOW,GARDEN,SERVICE nature
  class WATER,MUD water
  class LEVEE,HOME,DAMAGED built
```
