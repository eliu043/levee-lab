# Narrative principles for Levee Lab

Notes from playing *Half-Earth Socialism* (play.half.earth) through two planning sessions: the opening, the advisor tutorial, research and policy cards, production, parliament, stats, world, the first world-events phase, the end-of-cycle report and the second session card. Under each principle: what Half-Earth does, then what it means for Levee Lab. The last section says what Half-Earth does badly, so we don't copy that.

## What Half-Earth is, in one paragraph

You are the first lead planner of a world government (Gosplant), with 60 years in office. You aim for three goals (warming, extinction, emissions), and you lose in two ways: your rivals replace you if you run out of political capital, or the public removes you if contentedness falls below zero. Each 3-year planning session opens in a named city with five plain sentences. Then you spend political capital on cards: research, infrastructure and policies. You also shift production mixes and court nine parliamentary factions. You press Ready, events play out with an expert character introducing each, and a report converts every change into political capital gained or lost. The next session opens in another city.

## 1. Give the player a position they can lose

**Half-Earth.** You are elected, you have a term ("You have 60 years left in your tenure"), and you have two ways to lose: rivals remove you when political capital runs out, and the public removes you when contentedness drops below zero. The goals are what you aim for; the loss conditions are what you fear. Both are stated before the first move.

**Levee Lab.** The charter is a goal, but nothing can be lost. Give each role a seat: appointed to the parish coastal commission for a year, and heard at a public hearing in spring. Add one way to lose it, shared by every role: the families outside the levee stop trusting you, for example once too many sell or flood in one year. The charter stays the goal; trust becomes the thing to fear.

## 2. Open in a place and a moment, one line at a time

**Half-Earth.** The intro is one sentence per screen over photos: a premise, an institution, your election. The first session is "Havana, 2022", and the second is "Ouagadougou, 2025". The place changes every session, so time feels like travel.

**Levee Lab.** Open with a prologue built on our strongest fact: the federal levee closed around the West Bank suburbs, and the old ridge towns of Crown Point and Barataria are outside it. Every number in it comes from the model ("30 households stand outside the line"). Each season then opens at a place the coming event belongs to: the marsh edge, the developed ground behind the levee, the ridge road outside the line, the parish hall. *(Prototyped: `dist/narrative.mjs`.)*

## 3. Write the state of the world as sentences, not gauges

**Half-Earth.** Every session card reads like this: "People are content. Biodiversity is suffering. The world is still warming. Parliament is ready to work with you. You have 57 years left in your tenure." Five sentences, no numbers, and the last one counts down. The numbers live in a separate Stats tab.

**Levee Lab.** A season card has four or five sentences written from the model: marsh lost since spring, households in the winter water, families who have sold, the charter, and seasons left until the hearing. The rail and readings keep the numbers; the card carries the story. *(Prototyped.)*

## 4. Put the argument in the rules

**Half-Earth.**
- Political capital is the currency, so legitimacy is what everything costs.
- Siding with the Authoritarian in one line of dialogue makes them an ally. The ally's ability is "You won't lose if contentedness dips below 0": authoritarianism literally switches off the loss condition for an unhappy public.
- The next session, the ally comes back and proposes suspending parliament.
- The critique works because it is a rule you can feel, not a paragraph.

**Levee Lab.** We already have one of these: fill deepens the neighbours' water, and "No charter counts them." Find more, and make each one a rule rather than a caption:
- the Developer's buyers living inside the line;
- a buyout counting toward the Planner's charter while the town empties;
- the diversion feeding marsh while costing the fishing families downstream.

## 5. Give every choice a constituency, on the card itself

**Half-Earth.** Card fronts show the faces of the factions that support or oppose the card. Card backs list "Political Effects: Nay / Yea" with the same faces. A tooltip says "The Fanonist supports this. If you implement it, your relationship will improve." You can't make a neutral move.

**Levee Lab.** Five constituencies, each a pixel face:
- the families outside the line;
- the suburbs behind it;
- the Developer's buyers;
- the fishing families downstream;
- the Corps.

The action preview shows which of them back it and which oppose it, next to the cm and tiles it already shows. Standing with each group moves when you commit.

## 6. Characters instead of tooltips, and characters with opinions

**Half-Earth.**
- The tutorial is Gossy, a rose mascot, in pixel type. Your reply choices are tone ("Hello." / "Let's get straight to it!").
- The factions speak and argue in parliament. The Utopian is hopeful, the Authoritarian pushes urgency, and the Accelerationist says nothing so drastic is needed.
- When you side with the Authoritarian, Gossy says only "Hm."
- Each event is introduced by a named expert (the Climatologist), and each policy outcome is narrated by the faction that wanted it.

**Levee Lab.** Families already have names, histories and a memory of floods, so they can speak.
- The season card ends with one line from a family, chosen from what actually happened to them last season (flooded, a few cm deeper because of fill, selling, stayed after repairs). *(Prototyped.)*
- Later: a single guide voice, such as the parish engineer, who teaches the first season and is allowed to disapprove.

## 7. Facts on the back of the card

**Half-Earth.** Every card flips. The back carries the real-world basis: "Reducing speed of freighters by 10% increases fuel efficiency by a third." It also carries the political effects and an image credit. Party cards carry an epigraph (Adorno, for the Authoritarian), plus likes and dislikes played for comedy ("Shiny leather boots… / Freedom, dissent, improvisational jazz").

**Levee Lab.** We already write honest source notes (`evidence()` in season-dispatch.mjs). Move them to the backs of things: tile popovers, actions and season cards. Then the front stays playful and the back stays accountable.

## 8. Unlock the interface as the player learns it

**Half-Earth.** The tutorial unlocks one tab at a time. Govt is unavailable until you have added a card, Stats until you have met parliament, and Ready until you have seen the world. Each step is unlocked by doing the previous one, not by reading.

**Levee Lab.** The first season could show only the map, one action and the season card. The rail panes, readings and layers then appear when the season's event needs them.

## 9. Results pay for the next move

**Half-Earth.** The report converts each change into political capital: temperature −6, contentedness +10, extinction −3, emissions −5, completed projects +5. Gossy states the trade-off: "balance short-term improvements with your long-term plans." Outcomes directly feed your ability to act next session.

**Levee Lab.** At the spring review, convert results into next year's standing and funds: households kept dry, marsh still standing, families who stayed. The review is then a hinge into the inherited run, not only a score.

## 10. Make committing feel like committing

**Half-Earth.** Policies are swiped up into a scanner and stamped PASSED. Research is held in the scanner while the points drain into it, and the time to finish drops as you hold. Swiping down undoes. The verbs are physical.

**Levee Lab.** "Apply change" is a button. A stamp on the plate (RAISED, FILLED, BOUGHT OUT) fits our drawing language and costs little.

## 11. Be playful about grim things

**Half-Earth.** Marbled endpapers, a rose mascot, policy cards such as "Ban Outdoor Cats" and "'Green' Container Ships" in scare quotes, and jokes on the faction cards. The tone lets it be openly political without preaching.

**Levee Lab.** We keep the pixel art and bright colours for this reason (see memory: plate-identity-direction). The writing can be lighter too. For example, the nutria can get a line.

## What Half-Earth does badly

- **Long tutorial monologues.** Fifty-odd clicks of "Next" before the first Ready. Teach by doing; keep each voice line to one sentence and let the player skip.
- **No place to look at.** The world is a globe and a list of regions; land use is a treemap. Our map and plate are our advantage: the story should point at tiles, not replace them.
- **Everything is in a canvas.** No page text and no accessibility tree. Keep our cards as real DOM text.
- **Drag to commit hides the cost.** On the production screen it wasn't clear what a drag would do until it happened. Our preview-then-commit is better; keep it.

## Prototype in this pass

- **Prologue, "The line".** Seven short lines on a new run, one at a time, with every number from the model (households outside the levee, marsh tiles, the role's charter). It is skippable, and it is followed by the existing charter briefing.
- **Season cards.** At the start of summer, autumn and winter, a card gives:
  - the season, the year, and the place where the coming event lands;
  - four or five plain sentences on marsh lost, households in the winter water, families who sold, the charter, and seasons left until the hearing;
  - one line from a family, if anything happened to one last season.

## Next, in order

1. ~~**Trust as a loss condition** (principle 1), shown as one sentence on the season card.~~ Built: `dist/trust.mjs`. Trust starts at 6 of 10, moves each season from family events (floods, sales, your fill, repairs, buyouts) and is shown as a HUD chip, a season-card sentence and a review line. At 0 the parish replaces you. The Ecologist has no way to earn it back, and that is deliberate: see below.
2. **Constituency faces on the action preview** (principle 5).
3. **The spring review rewritten as a hearing**, in which the five constituencies each say one sentence (principles 6 and 9).
4. **Card backs for sources** (principle 7).

## Decided: some roles cannot win here

Balance is not the goal; the game is commentary on these roles and on the state of resilience in these places. The Ecologist is the clearest case. On the preserve, nothing in their kit reaches the families' water:
- Restoring every eligible site gives 26 tiles of planted marsh after a year, and lowers the winter water at no home on any of three seeds. The surge reaches each home by its least-resisted path, and no restore site lies on all of them.
- Clearing nutria leaves the marsh's lowering at the homes unchanged.
- The 30-year projection keeps the same 30 households in the water.

So the Ecologist can lose trust and cannot earn it. The game says so in their own run, from the model rather than as an assertion (`marshHelped`, `ecologistReach` in `narrative.mjs`):
- the prologue: "Your work is the marsh; the families outside the line will judge you anyway";
- every season card: "The 26 tiles of marsh you planted lower no one's water this year: the surge goes around them";
- the removal screen: the same line, then "The parish replaced you anyway".

If a change to the model ever lets planted marsh lower someone's water, the line changes with it. We do not turn up marsh drag to make the role winnable.

## Event scenes (built)

Half-Earth puts a dithered photograph on every event. Our version is drawn, not photographed: small pixel scenes in our palette, and every figure in them is a number from the model (`dist/event-art.mjs`). The queue outside the parish hall is the trust meter. The for-sale signs on the ridge road are the families selling. Spring's charter screen shows the marsh edge with one nutria per occupied tile, and the prologue shows Ida at night: lit houses behind the levee, water in the houses outside it, one house per five households in the winter test.

## Public support (built, replaces trust)

Trust measured only one constituency. Public support measures three, one per landscape index: the families outside the line (flood risk), the fishing families (the marsh) and the parish tax base (property value). See `DESIGN.md`, pass 8, for the weights.

**Revised decision (2026-12-19):** every role should be winnable but difficult, as the real situation is. The Ecologist now has a route: hold the fishing families through restoration and clearing, while the families outside the line still lose confidence, because the winter water reaches the ridge along Bayou Barataria, a navigation channel the Ecologist cannot plant. Marsh placed in that channel beside the homes would lower the water at all 12 of them. The next step is to measure bank restoration along the bayou edge as a slow, expensive, salt-limited action.

Known trade-off to surface later: restoring open water removes shrimp nursery tiles (77 to 61 when every site is restored), so the fishing families' interest and the Ecologist's charter do not fully align.
