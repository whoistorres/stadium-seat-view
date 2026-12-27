# Stadium Seat View: Project Document

A complete record of the project: what it is, how it is built, how it was developed and verified, what is still approximate, and what it would take to turn it into a product.

For day-to-day use, see [README.md](README.md) (run instructions, config reference, plugging in a real stadium). For full test data, see [docs/VERIFICATION.md](docs/VERIFICATION.md).

---

## 1. Summary

Stadium Seat View is a web app that lets football fans preview the view from any seat in a stadium before buying a ticket. It renders a procedurally generated stadium in 3D in the browser. Fans can orbit the bowl, click a section, click a seat and fly into a first-person view from that seat. Prices, availability and filters come from a mock ticketing data file.

The generator is driven by a config file per venue. Each stand can have its own tiers, rows, roof and corner shape, and real block names. Besides the generic default stadium, the project includes an approximate model of St James' Park, Newcastle, fitted to public map data and checked against fan seat photos.

| | |
|---|---|
| Stack | Vite 8, TypeScript 7, Three.js 0.187. Plain DOM/CSS UI. No backend, no other runtime libraries |
| Size | About 4,800 lines of TypeScript plus one stylesheet |
| Default stadium | 120 sections (101–140, 201–240, 301–340), 54,244 seats, cantilevered roof |
| Venues | `default`, `four-stands` (example of mixed stands), `st-james-park` (approximate, 51,826 seats) |
| Tickets | 4 price categories, 34,824 seats sold (64%), deterministic mock data |
| Output | Static site (`dist/`), about 670 KB of JavaScript (174 KB compressed) plus 1.9 MB of JSON data |
| Repository | https://github.com/whoistorres/stadium-seat-view (MIT licence; the St James' Park config is under the ODbL, see that file) |

![Overview](docs/screenshots/orbit.jpg)

---

## 2. Status at a glance

**Done**
- All six planned phases: stadium, seats and selection, seat-view camera, ticketing layer, realism and mobile, documentation
- Sightlines designed so every seat sees the near touchline over the head in front: minimum 84 mm clearance, median 115 mm
- Camera never enters the building: 0 violations across 11,223 checked animation frames and 96 forced-camera tests
- 60 fps on High on an Intel Iris Xe at window sizes up to 2560×1440, with adaptive resolution on large windows
- Keyboard-only use, accessible names and WCAG AA colour contrast checked; issues found were fixed
- README, verification report and screenshots
- Config-driven venues: per-stand overrides, any number of tiers, round or square corners, overhanging tiers, real block names and lettered rows
- St James' Park modelled approximately and checked against fan seat photos (see section 8)

**Known gaps**
- St James' Park is approximate: rakes, roof sizes and the upper-tier overhang are fitted estimates. Its blocks follow the club's 2026-27 block map and its rows and seat numbers follow fan photo tags (counts are the furthest-back row tagged, so a few blocks may be a row or two short)
- Ticketing is mock data with no real ticketing-system integration
- A full-screen 4K window on this laptop's GPU reaches about 53 fps on High in upper-tier views (Low holds 60)
- Not tested on:
  - Android phones (one iPhone has been tried, see section 8)
  - other GPUs
  - Firefox or Safari themselves (Playwright's Firefox and WebKit builds are smoke-tested: see section 8)
  - screens faster than 60 Hz
  - with a screen reader

---

## 3. How to run

Requires Node.js 20+ (developed on Node 24).

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # type-check + static build into dist/
npm run preview      # serve dist/
npm test             # Vitest: generators, tickets, adaptive resolution
npm run test:webkit  # Playwright smoke test in WebKit (Safari's engine)
npm run test:firefox # the same smoke test in Firefox
```

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs the type check, the tests and a build on every push to `main` and every pull request, and fails if the build would change the committed `public/data` files. Two more jobs run the browser smoke test: WebKit on a macOS runner, Firefox on a Linux one (in a virtual display, see section 8).

Starting the dev server or a build regenerates `public/data/stadium.json` and `public/data/tickets.json` from a config. `STADIUM_CONFIG=<name>` picks one from [`src/config/index.ts`](src/config/index.ts) (default: [`src/config/stadiumConfig.ts`](src/config/stadiumConfig.ts)); in PowerShell, `$env:STADIUM_CONFIG='st-james-park'; npm run dev`. Only the default config is written to `public/data`; any other is served from memory in dev and written to `dist/data` in a build, so a venue preview can't leave its data behind to be committed. Set `STADIUM_DATA=external` to keep hand-supplied data instead.

A specific seat can be linked directly, for example `http://localhost:5173/#S-324-R22-N09`.

---

## 4. Features

### Stadium model (procedural)
- **Pitch:** 105 × 68 m, with full markings to the Laws of the Game:
  - halfway line and centre circle
  - penalty areas, goal areas, penalty spots and arcs
  - corner arcs
- **Around the pitch:** goals with nets, mowing stripes, a surrounding track and advertising boards.
- **Bowl:** three tiers in a rounded-rectangle shape.
  - Lower tier: 24 rows. Middle tier: 10 rows. Upper tier: 22 rows.
  - Each tier has 8 sections per sideline, 4 per end and 4 per corner.
  - Sidelines, ends and corners are distinct zones.
- **Sightline-designed rake:** each row's step height is calculated from a target sightline clearance, so the steps get slightly steeper towards the back. Rakes are about 24°→31° (lower), 31°→32° (middle) and 34°→35° (upper), capped at 35°.
- **Roof:** a cantilevered ring reaching 30 m in over the seats, with girders and a row of floodlight fixtures. It clips the top of the view from upper rows.
- **Building:** generic walls between tiers, walkways, a back wall and an outer facade.
- **Seats:** 54,244 of them, drawn as one instanced mesh per section. Each chair is 10 triangles up close and 4 far away.

### Venue configs
- **Per-stand overrides:** the bowl has eight pieces (four sides, four corners). Each can have its own tiers and rows, sections, roof (or none), concourse depth and distance from the pitch, or be left empty.
- **Any number of tiers**, numbered front to back.
- **Corners:** round (rows curve round) or square (rows run straight on and meet at the diagonal, as in a filled-in corner).
- **Overhanging tiers:** a negative `setback` hangs a tier out over the back rows of the tier below. Its underside rises going back at the rake of the tier's first rows, as a real stepped soffit does, and every row beneath must keep 2.4 m of headroom.
- **Real names:** `blocks` gives a stand's real block names in place of numbers; `rowLabels` gives lettered rows (A–Z, then AA, BB…) or any list; `seatNumbers` numbers seats across a whole stand instead of per block, from either end and from any first number.
- **Sightlines per stand (optional):** `bowl.sightlines: 'stand'` designs each stand's rake for its own distance to the pitch, for grounds of separate stands. The default shares one distance so matching stands join seamlessly.
- **Outside:** each stand's outer wall can be concrete, glass (curtain wall, windows lit in the evening), cladding panels or brick, drawn in flat colours for the overview, with a paved apron round the building. Nearby buildings can be listed too (`exterior.surroundings`), drawn as flat-roofed blocks in flat colours and kept clear of the stadium's walls.
- **Bands of blocks:** a tier's rows can be split into bands of blocks stacked front to back (`bands`), each with its own block names and, if needed, its own row labels, for stands where, say, L1 blocks sit in front of L2 blocks. Geometry and sightlines are unchanged; row numbers start again in each band.
- **Seat numbers round a corner:** `seatNumbers.continueFrom` carries a stand's seat numbers on from its neighbour's, row by row, as St James' Park's Level 7 runs from the Milburn Stand round to the Leazes End.
- **St James' Park:** Milburn Stand and Leazes End two-tiered with the upper tier wrapping their corner under one big roof, East Stand single-tiered, Gallowgate End split by a walkway, round corners (in OSM their outer walls are quarter circles). Every block named as on the club's 2026-27 block map, with the stand prefix used on fan photo tags and ticket sites (MSL1A, LSL7F, ESA, GSQ, LWCL7C, LECB…), in bands where the map stacks them. Rows lettered without I or O, doubled (AA, BB…) at the front of the lowest levels, and seats numbered right to left along each band, all from 362 fan photos tagged with block, row and seat. Pitch gaps and stand depths come from the OpenStreetMap building outline. Outside: glazed Milburn/Leazes backs, brick East Stand, clad Gallowgate (chosen to read as the ground from above, not surveyed). Only the stadium is shown: the 143 OpenStreetMap buildings within 360 m of the centre spot (Leazes Terrace, the RVI, the university, student blocks) are kept in the repo but switched off.

### Camera
- **Orbit mode:**
  - rotate, zoom and pan with mouse or touch
  - limits on how far the camera can go
  - automatically lifted over the stands and roof, so it can't enter the building: how low it may go is worked out from the built model itself (every triangle of the stands, roof, facades, screens and stairs), 3 m above the highest surface and at least 1 m from the side of anything, rising 3 m per metre in front of a roof edge or tall wall
- **Section view:** clicking a section flies the camera to frame it, and dims the other sections.
- **Seat view:**
  - first-person camera 1.2 m above the step the seat stands on
  - initially aimed at the nearest part of the pitch (the centre of the pitch-wide square closest to the seat), so corner and end seats face their own end the way a fan does; the Centre spot button or C switches to the centre spot
  - drag or W/A/S/D to look around, up to ±110° left/right
  - field of view 60–100° by slider, mouse wheel or +/−
  - R recentres the view
- **Animated flights:** the camera arcs in over the roof and drops into the bowl, entering the seat along its own line of sight. Short moves to a neighbouring seat are quick hops that arc upwards so they clear the walls at the front of each tier.
- **Portrait phones:** the FOV setting applies to the screen's width, so the whole pitch fits (vertical FOV capped at 105°).

### Seat selection
- Hover tooltip: section, row, seat number, category, price and status.
- Click a section to zoom in, then click a seat to fly into its view.
- Section → Row → Seat dropdowns do the same without precise clicking. They show free-seat counts and disable sold seats.
- **Your ticket:** type the section, row and seat printed on a real ticket to fly to that seat's view. Sections match without case, spaces or hyphens (`LWC-L7E`, `lwcl7e`), and without the stand prefix when only one stand has a block of that name (`L4X`); otherwise the candidates are listed. Where the model numbers a block differently and the block's real numbers are known (`ticketSeats` in the config), the seat is placed in proportion along the row: real LS-L7M runs 532–566, so 549 lands in the middle. Some ranges are estimates, and the note says so. Elsewhere a missing number shows the nearest number in the row, with a note that the real seat could be further along. The note shows in the panel, over the seat view for 6 seconds (on a phone the panel folds away for the view), and as "(ticket: seat 549)" in the folded panel's summary line until another seat is chosen.
- Keys:
  - arrow keys move to the adjacent seat or row, crossing aisles, sections and tiers, and skipping sold or filtered seats
  - Esc returns to the overview
- On-screen buttons for the same seat moves, for touch and mouse-only users.
- Seat IDs are stable and deterministic, for example `S-214-R12-N07`. The selected seat is kept in the URL, so links can be shared and reloaded.

### Ticketing layer (mock)
- **Four price categories:**

  | Category | Base price | Seat prices (default stadium) | Pattern |
  |---|---|---|---|
  | A Premium | €145 | €125–170 | solid |
  | B Central | €95 | €75–110 | stripes |
  | C Standard | €65 | €50–75 | dots |
  | D Value | €40 | €35–45 | crosshatch |

  Colours come from a palette designed to stay distinguishable for colour-blind viewers. Each category also has a letter and a pattern, so colour is never the only cue.
- **Per-seat prices:** the category is the price zone; each seat has its own price, stored as runs of `[price, seats]` along each row (one run per row for per-row pricing). The mock prices go by row (the first rows cheaper, the middle of a tier dearest, the back of the top tier cheaper) and by position (near halfway dearer), in €5 steps. The legend, dropdowns and tooltips show price ranges; seat card, seat dropdown and seat tooltip show the seat's own price.
- **3D colouring:** available seats show their category colour, sold seats are grey, and seats outside the filters fade, seat by seat.
- **Section tags:** a floating "214 C" tag on the front wall of each section, fading in as the camera gets closer.
- **Legend and filters:** the legend doubles as the category filter. There are min/max price sliders in €5 steps across every seat price, live counts of matching free seats, a Reset button and a section-tag toggle.
- **Sold or filtered seats** can't be selected by click, dropdown or arrow keys. Clicking one shows the reason, which also works on touch screens.
- **Seat card:** shows the seat's details, a "View from this seat" button and a "Select seat" button. Select stores the seat in the app's state; there is no checkout.
- **View notes:** the seat card says what limits the view, worked out from the model: sightline clearance over the head in front (or the front wall, for a tier's front row; for the first row of a band of blocks further back, the head in front is in the last row of the band in front) rated against the 60/90/120 mm guidance; whether the seat is under the roof or the tier above, and how high you can see before its edge; distance to the pitch and centre spot and eye height.

### Realism
- **Day:** a gradient sky, distance fog, and sun shadows from the roof and stands onto the seats and pitch. Shadows are drawn once and redrawn only when lighting changes.
- **Evening:** a dark sky, an overhead white light standing in for the floodlights, four corner spotlights, glowing roof fixtures, brighter ad boards and a darkened building exterior.
- **Crowd:** 33,000+ seated figures, one on every sold seat.
  - Team colours from the config: home kits (plain or vertical stripes, drawn in the shader), an away end in the away kit, and about 4 in 10 fans in dark coats. A generic mix when the config has none. St James' Park: black-and-white stripes; away fans across the whole straight Leazes Level 7 (blocks LL7F–LL7M and L7F–L7M, 4,902 model seats), as the club's block map marks it. The usual league allocation is up to about 3,000.
  - Faces from the front and hair from behind.
  - Slight random turn and size for each figure.
  - Two detail levels.
  - The figure on the camera's own seat is removed.
- **Stadium details:**
  - Aisle stairs between neighbouring sections, two steps per row with yellow nosings, found from the seat rows.
  - Tunnel mouths at the top of each aisle where the wall there is tall enough: under an overhanging tier, in the front wall of a tier above a walkway, or in the back wall of the top tier.
  - Scoreboards on the front of a stand's roof (or its back wall), showing a lit generic scoreline by day and night. St James' Park has three, for 2026–27: Gallowgate End (confirmed in the club's Fan Advisory Board minutes), Strawberry Corner and Leazes End (press reports of the same meeting). Positions along each stand and sizes are placeholders.
  - Handrails down the middle of aisles steeper than 25° (UK Green Guide practice), a metre high, in stretches of four rows with a row open between them to step into the rows.
  - Vomitories: tunnel mouths coming up through the lower tier at every other aisle of the straight stands, from row 9. The aisle stairs stop at the mouth's front and start again behind it; it has a floor level with its first row, side walls stepping up with the rows, a dark mouth in the back wall and guard rails along the walls. The rows above the mouth clear it by 2.55 m. Seats they take are left out (204 in the default stadium, with the players' tunnel).
  - Players' tunnel at halfway in the stand behind the dugouts, through the front rows until the rows above clear it, with an extendable white canopy out to a metre short of the touchline (at most 6 m); the advertising boards stop for it. At St James' Park it comes out of the Milburn Stand between L1F and L1D, where the club's map has no L1E (36 seats left out).
  - Team dugouts by the halfway line with clear canopies, backing onto the advertising boards (which stop either side of them). The seat card says when a dugout hides part of the near touchline.

### Quality and performance
- **Low/High switch:**

  | | High | Low |
  |---|---|---|
  | Shadows | on | off |
  | Crowd | every sold seat | 40% of sold seats |
  | Detailed crowd figures within | 45 m | 25 m |
  | Detailed chairs within | 70 m | 35 m |
  | Far seats | 4-triangle chair | 2-triangle card |
  | Pixel ratio | up to 1.5× | 1× |

  Touch screens and narrow windows start on Low.
- **Adaptive resolution:** aims for the display's refresh rate (measured from the gaps between frames). When the frame rate stays below it, it renders fewer pixels, one step at a time. A steady 30 fps gets a short trial first, in case the browser is capping it to save power.
  - At 60 Hz: floor of 0.7× on ordinary windows, about 1080p-equivalent sharpness on very large ones.
  - Above 60 Hz: floor of 85%. If that still can't keep up, it aims for a sharp 60 fps at full resolution instead, and retries the display rate later.
  - It steps back up once performance is steady, waiting longer each time a step back up (or a retry of the display rate) has to be undone.
  - The fps readout shows when resolution is reduced, for example "60 fps · 76% res", or "60 fps target (display 144 Hz)" when it has settled for 60.
- **Floodlights only in the evening:** the four corner spotlights are taken out of the scene by day rather than dimmed to 0, since every lit material works out every light in the scene for every pixel. The evening versions of the materials are compiled in the background once the page is idle, so the first switch doesn't stall.
- **Loading screen** with progress steps, and an FPS readout in the top bar.

### UI and accessibility
- **Desktop:** a side panel.
- **Mobile:** a bottom sheet that shows the current seat and price, and folds away when you enter a seat view. On a phone held sideways it is a side panel instead, folding to a strip.
- **Labels:** every input has a label, the time and quality switches are labelled groups, and buttons have descriptive names.
- **Keyboard:** everything works without a mouse, focus rings are visible, and focus is kept when controls hide or become disabled.
- **Contrast:** all text meets WCAG AA (4.5:1).

---

## 5. Architecture

### Module map

```
plugins/stadiumDataPlugin.ts   Vite plugin: config -> data at startup (default: public/data/*.json; others: served from memory)
src/
  config/index.ts              Named configs that STADIUM_CONFIG picks from
  config/stadiumConfig.ts      Default generic stadium
  config/examples/, venues/    Four-stands example; St James' Park (approximate)
  data/                        No three.js in the generators
    types.ts                   StadiumConfig, StadiumData, TicketData
    generateStadium.ts         config -> StadiumData (pure, deterministic; sightline-designed rake)
    generateTickets.ts         StadiumData -> TicketData (seeded mock)
    bowlPath.ts                bowl geometry (round or square corners), shared by generator and renderer
    openings.ts                where the players' tunnel and vomitories cut through the seats
    overhang.ts                where a tier hangs over the one below; shared by generator, renderer, camera
    viewNotes.ts               per-seat view notes for the seat card: clearance, cover, distances, dugouts
    loadData.ts                load + validate stadium.json; seat indexing; neighbour search
    tickets.ts                 load + validate tickets.json; availability and filter lookups
    seatId.ts                  "S-214-R12-N07" format and parse
    ticketLookup.ts            real ticket (section, row, seat) -> model seat
  state/store.ts, actions.ts   Tiny pub/sub store; every user intent goes through actions
  camera/cameraController.ts   Orbit, section and seat views; animated flights
  interaction/                 Picking (section proxies + seat raycast), pointer, keyboard
  scene/                       Pitch, stands, seats, roof, crowd, labels, lighting, quality;
                               aisles.ts (stairs, tunnel mouths), details.ts (scoreboards, dugouts),
                               clearance.ts (how low the free camera may go, from the built meshes),
                               openings.ts (players' tunnel, vomitories), rails.ts (handrails)
  ui/                          Panel, legend/filters, overlay, tooltip, HUD, styles
tests/                         Vitest: generators, tickets, ticket lookup, adaptive resolution (simulated GPU)
.github/workflows/ci.yml       Type check, tests, build and a public/data check on every push and PR
```

### Data flow

```
config (STADIUM_CONFIG) --(Vite plugin at startup)--> stadium.json + tickets.json
                                                       |
                                     fetched + validated at page load
                                                       |
                Stadium / Tickets indexes --> scene builders (steps, seats, crowd, labels)
                                                       |
   pointer / keyboard / panel --> actions --> store --> seat colours, panel, overlay, camera
```

The renderer reads only the JSON, never the config. Swapping in a real stadium is a data change, not a code change.

### Key design decisions

| Decision | Why |
|---|---|
| Seat data as plain JSON, stored as `[seat, x, y, z, yaw]` tuples | Swappable for a real venue; compact; IDs derived from the numbers, not array positions |
| Steps under the seats built from the seat rows themselves | They always match whatever seat data is loaded |
| One InstancedMesh per section, not one for all 54k seats | Off-screen sections are skipped cheaply, recolouring touches one section at a time, and seat picking only tests one section |
| Invisible low-poly sheet over each section for picking | Testing 120 sheets is far cheaper than testing 54k seats; the exact seat is found afterwards within that section only |
| Two detail levels for seats (10/4 triangles) and crowd (30/4) | Cut the triangle count from 1.3 M to about 0.25–0.5 M |
| Shadows drawn once, redrawn only when lighting changes | Nothing that casts a shadow moves, so redrawing every frame would be wasted |
| Camera flights travel above the building, then enter along the seat's own line of sight | The line of sight is the one path guaranteed to be clear under the roof |
| Step heights solved from a sightline target (standard stadium design method) | Guarantees views over heads instead of hoping a fixed rake works |
| Lower resolution rather than switching shadows off when slow | Measured as the effective fix (the slow views were limited by pixel count), and it avoids the lighting visibly popping |
| No state or animation library | The store is about 40 lines and the camera easing is one function; fewer dependencies |

---

## 6. Data model and configuration

Full reference in [README.md](README.md#stadium-config). In short:

- **Config (`StadiumConfig`):**
  - pitch size and run-off distances
  - corner radius and corner shape (round or square), seat spacing, aisle width
  - sections per zone
  - per tier: rows, row depth, minimum rake, sightline target (`cValue`), setback (negative = overhang), lift, front-wall height, row labels
  - roof and facade dimensions
  - eye height
  - per stand (`stands`): name, its own tiers and their changes, sections or real `blocks`, roof, concourse depth, run-off, corner shape
- **`stadium.json`:** pitch size, seat-spacing hints, an optional generic `shell` (the walls and roof), and `sections[]`, each with rows of `[seat number, x, y, z, yaw]`. Coordinates: origin at the centre spot, X along the pitch, Z across, Y up, metres.
- **`tickets.json`:** the price categories, a category per section, and the sold seat keys per section.
- **Seat IDs:** `S-{section}-R{row:2}-N{seat:2}`. The section is the block name where the config gives one (`S-LSL1C-R06-N11`); the row is always its number, even when it is labelled with a letter.

The README includes a tested CSV → `stadium.json` converter: it round-tripped all 54,448 seats identically.

---

## 7. Development history

The work followed an agreed plan in six phases, stopping after each for review.

| Phase | Delivered | Problems found and fixed |
|---|---|---|
| 1. Scaffold, pitch, empty bowl | Vite/TS/three setup, config, data generator, pitch with markings, goals, boards, stepped stands, orbit camera | Data file not written early enough for the first page load; the config loader needed explicit `.ts` import extensions |
| 2. Seats and selection | Instanced seats, section picking, tooltip, click to zoom/select, dropdowns, link to selected seat | 24-triangle chairs made 1.3 M triangles: rebuilt at 10/4 triangles with two detail levels; hidden Back button still showing; Esc guard bug |
| 3. Seat-view camera | Animated flights, drag/WASD look, FOV slider, arrow-key seat moves, seat toolbar | Short hops could pass through the walls at the front of each tier (now arc upwards); pasted seat links ignored in the same tab |
| 4. Ticketing layer | Seeded `tickets.json`, category colours, legend/filters, sold seats blocked, seat card, "Select seat", section tags | Price slider steps couldn't reach €145; silent failure when no seat in that direction; section tags covered the seats when zoomed in; misleading green "Sold" button |
| 5. Realism, crowd, mobile | Roof, sky, shadows, day/evening, crowd, Low/High, loading steps, mobile bottom sheet | Loading hung in background tabs; a shadow type removed in three 0.187; heads looked like big brown cubes; building exterior looked sunlit at night; mobile labels showing; narrow pitch view in portrait |
| 6. README and verification | README, verification report, screenshots, benchmark helper | See section 8: poor lower-tier sightlines, front row too close to the corner flag, slow frame rate on large windows, keyboard focus and contrast issues |

After the six phases the project went under git and onto GitHub, and work moved to real venues:

| Date | Commit | Delivered |
|---|---|---|
| 2026-11-13 | Per-stand config; any number of tiers; MIT licence | Each of the eight bowl pieces configurable; tiers no longer fixed at three |
| 2026-11-13 | St James' Park venue | Approximate model from the OpenStreetMap outline and published facts |
| 2026-11-18 | Fit to fan seat photos | Camera fitted to pitch markings in fan photos; Level 7 raised to match a row F photo, Gallowgate split by its walkway, Gallowgate roof made to fall towards the pitch (and seat flights kept under such roofs) |
| 2026-11-18 | Square corners | Filled-in corners; corner seat flights aim at the corner's centre so they never cross the next stand |
| 2026-11-18 | Block names and lettered rows | Real block names per stand and tier; row letters shown everywhere in the UI |
| 2026-11-20 | Overhanging tiers | Negative setback with underside, headroom check and camera handling; St James' Park upper tier given an estimated 4 m overhang |
| 2026-11-20 | Sightlines per stand; outside of the stadium | Optional per-stand rake design (used by the four-stands example; St James' Park keeps the shared design so its Milburn–Leazes wrap and photo fit hold); facade styles and a paved apron |
| 2026-11-26 | View notes; seat numbering | Seat card explains what limits each seat's view; seats can be numbered across a whole stand, from either end, ready for the St James' Park block map |
| 2026-11-26 | Seat view aim; stadium details | Seat view faces the nearest part of the pitch, with a centre-spot toggle; aisle stairs, tunnel mouths, scoreboards and dugouts. The dugouts' back wall was made clear above a low panel after it blocked the view from the front rows behind them |
| 2026-11-26 | Per-seat pricing; team colours | Seat prices vary by row and position within each price zone, and every filter, count and colour works per seat; the crowd wears home and away kits, with stripes |
| 2026-11-26 | Venue previews kept out of `public/data` | Twice a St James' Park preview (once relaunched by the desktop app after being stopped) overwrote the committed default data just before a commit; caught before pushing. Non-default configs are now served from memory instead of written to disk |
| 2026-11-26 | Tests and CI; refresh-rate matching | 68 Vitest tests and a GitHub Actions workflow. Adaptive resolution now aims for the display's refresh rate, accepting at most a 15% drop in resolution before settling for a sharp 60 fps. A first simulation sat at 138 fps on a 144 Hz display, inside a 4% margin and never adjusting, though that means a dropped frame every fifth of a second; the margin became 3% |
| 2026-11-26 | St James' Park research applied | Research (via Gemini) checked against the model. Dugouts and away end already matched. Screens moved from the two ends to the Leazes End, Milburn Stand and Strawberry Corner. A fourth away section was planned to reach about 3,000 seats, but each section is 874 seats, so it would have made 3,496; the away end stays at three. Third-party block codes (MSL1A–I, ESA–M, GSA–V…) were not applied: their order and tiers are unknown, and their counts don't match the model's sections. One press source couldn't be opened (HTTP 403). Checking in the browser also showed the new refresh-rate detection reading a 60 Hz screen as 64 Hz (frame-timing jitter) and wrongly settling for 60; it now averages the gaps near the median and needs two seconds in a row to agree on a common rate |
| 2026-11-26 | St James' Park blocks from the club map | The club's 2026-27 block map (its "Seating Categories" PDF) settled what the research could not. Tiers can now be split into bands of blocks stacked front to back; every block on the map is a section, with the ticket sites' stand prefix. Away fans cover the whole straight Leazes Level 7 (12 blocks, 4,902 seats), as the map marks. The club's own minutes confirm a Gallowgate screen and no source was found for the Milburn one, so the screens are Gallowgate End, Strawberry Corner and Leazes End. Model capacity rose from 52,162 to 53,804 (club: 52,719) because the real blocks are wider, with fewer aisles. Checking showed the first row of a band further back had no sightline note; it is now measured over the last row of the band in front. The browser's PDF viewer offered a save dialog instead of showing the map, and that saved a copy into the project folder; it is kept out of git, and the map's facts (not the file) are in `docs/research/st-james-park.md` |
| 2026-11-26 | St James' Park rows and seat numbers re-fit | 362 fan photos on A View From My Seat, tagged with block, row and seat, gave real row letters (no I or O; doubled at the front of the lowest levels), the corner prefixes (LWC, LEC, GEC, GWC) and seat numbers running right to left along each band, Level 7 in one run round the Milburn–Leazes corner. They also showed the model's Milburn/Leazes tiers were the wrong depth: Level 7 is about 28 rows (31 in the Leazes End), not 46, and the lower tier about 51, not 32. With the bands in place, the Leazes Level 7 photo's row F had drifted 5 m too high. The re-fit puts real L7 row F back where the photo was taken, which needs Level 7 to hang about 16 m out over the lower tier. With the old flat underside that left no headroom for a lower tier with useful sightlines, so overhang undersides now rise with the tier above, as real ones do. The lower tier's sightline target dropped to 20 mm so the seats under Level 7 keep the far side of the pitch. The council's planning portal could not be reached for the overhang (its old address no longer exists and its servers didn't answer). Camera flights found a stray tunnel mouth where the Leazes lower tier meets the Leazes East Corner: their rows happen to sit at the same heights for a while, so an aisle was built across the join; aisles between two stands now need matching rows all the way up |
| 2026-11-29 | St James' Park East Stand and Gallowgate West Corner rows | The East Stand gets its 37 tagged rows (A–F to row R, then the "East Stand Upper" H–M to row W) instead of 28. OSM leaves only about 29 m from its front row to the outer wall, so its rows (and its corners', so they line up) are 0.76 m deep, as in an older stand; its roof is lengthened to cover them. The Leazes East Corner's back blocks go to row S. The Gallowgate West Corner's back blocks stop at row Y (23 rows, not 38): behind them the club's map has The Rooftops hospitality, so the corner keeps the Gallowgate End's outer wall and its roof carries on level with the Gallowgate End's. Capacity 52,681, 38 under the club's 52,719 |
| 2026-12-02 | Camera clearance from the built model | How low the free camera may go (orbiting and on flights) is now worked out from the meshes themselves instead of each stand's cross-section: every triangle's highest point on a 0.5 m grid, 3 m above that, kept 1 m from the side of anything and sloping off at 3 m per metre. The old clearance was never inside the building, but at St James' Park it let the camera sit up to 2.7 m below a roof edge or rib less than a metre away. It also needed a shell, so a venue's own loaded model wasn't covered; now any meshes can be passed in. `src/data/envelope.ts` removed. Also removed the refresh-rate item from the roadmap (done on 2026-11-26) |
| 2026-12-02 | Handrails, vomitories and a players' tunnel | Handrails down aisles steeper than 25°. Tunnel mouths coming up through a tier's seats (`vomitories` on a tier: from row 9 of the default lower tier, at every other aisle of the straight stands), with walls, guard rails and a dark mouth; the aisle stairs stop at them and carry on behind. A players' tunnel at halfway behind the dugouts with an extendable canopy (`details.playersTunnel`, on by default); the ad boards stop for it. Seats the openings take are left out of the data: default 54,448 → 54,244, St James' Park 52,681 → 52,645 |
| 2026-12-03 | Buildings round St James' Park | 142 OpenStreetMap buildings within 360 m, as flat-roofed blocks coloured by use, placed from the stadium's own OSM outline (`scripts/osm-surroundings.mjs`); any that would touch the stadium are left out. They darken in the evening, block seat picks behind them and keep the free camera above them |
| 2026-12-03 | Phone-sized check | Emulated phone on St James' Park: Low now draws far seats as 2-triangle cards and keeps detailed chairs within 35 m; floodlight spotlights are left out by day at every quality (19–29% of a phone-sized frame) and the evening materials compile in the background (first switch 390 ms → 41 ms) |
| 2026-12-04 | WebKit smoke test | Playwright test in WebKit (Safari's engine) for both venues at desktop and iPhone sizes, run locally and on a macOS CI runner; `THREE.Clock` swapped for `THREE.Timer` |
| 2026-12-04 | Firefox smoke test | The same Playwright test in Firefox at desktop and phone size, run locally and on a Linux CI runner; the test now checks the Day/Evening and Low/High radios themselves rather than clicking their labels |
| 2026-12-08 | Firefox CI job fixed | The first CI runs failed. Headless Firefox on the Linux runner failed at once (most likely no WebGL); on the macOS runner it drew, but at 3.5–8.4 s a frame. It now runs on Linux in a virtual display (`xvfb-run`, headed), where WebGL is drawn by Mesa's llvmpipe at 160–450 ms a frame: 4 of 4 pass in under 3 minutes. The test finishes a camera flight directly if it hasn't landed after 20 s, CI allows 5 minutes a test, and CI reports failures and the WebGL renderer as annotations on the run |
| 2026-12-09 | St James' Park round corners | The OSM outline shows every corner's outer wall as a quarter circle about the corner of the stands' inner edge (radius about 30 m by the East Stand, 43 m Gallowgate–Milburn, 64 m Milburn–Leazes), so the corners are now round, rows curving round them, instead of square. The corners hold about 3,500 fewer seats (capacity 52,645 → 49,118, club 52,719), the last OSM building left out now fits, and Level 7 seat numbers run further short of the tags by the Leazes End: the model fits too few seats in each row, which the square corners had partly hidden. Looking diagonally across a square corner's rows had also flattered those seats' sightlines; the Leazes West Corner's Level 7 now has 2,878 seats with a hidden near touchline, against 729. Camera flights over every corner section: 712 flights (51,264 frame steps), 0 hits |
| 2026-12-09 | Stadium only at St James' Park | The buildings round the ground are switched off, so only the stadium model is shown. Their OSM data, the script that makes it and the generator's support stay, with tests, so one line of venue config brings them back |
| 2026-12-09 | St James' Park seats per row | The OSM inner edge has sharp corners and the corner arcs centre on them, so the corners' front-row radius went from 6 m to 0.5 m: the straight stands now run the inner edge's full length, 12 m longer each. Fitted against the fan photo tags' seat numbers: with 0.5 m seats, Milburn L1, L7 and LL7, Leazes L1–L6 and the Gallowgate End now mostly land within 10 of the tags, and the tags inside the model's block ranges rose from 17 to 26 of 78. Narrower seats (0.46 m) would match the numbers a little better but give about 56,000 seats against the club's 52,719, so real numbering probably has gaps and 0.5 m stays. Capacity 49,118 → 51,826. The small radius exposed a bug: the corner's nearest gap to the pitch assumed a radius at least as big as the run-offs, and came out as 0.5 m, which would have steepened every rake; it now handles any radius (tests). Camera flights over every section: 1,958 flights in and out of the front, middle and back row (both end seats) of all 165 sections, about 140,000 frame steps, 0 hits |
| 2026-12-20 | CI actions updated | `actions/checkout`, `actions/setup-node` and `actions/upload-artifact` moved from v4 to v7, which run on Node.js 24; GitHub had warned that v4's Node.js 20 runtime is deprecated on its runners |
| 2026-12-20 | Find a seat from a real ticket | The panel has a "Your ticket" form: section, row and seat as printed, and the view flies there. Built because the model's seat numbers differ from the real ones in places (Level 7 round the Milburn–Leazes corner and across the Leazes End, the East Stand's front blocks), so a fan's real number could find no seat. Where the number is missing, the nearest seat by number in that row is shown with a note; this was wrong for blocks whose whole numbering is shifted, and was fixed on 2026-12-27 (see that row). A section can be typed without its stand prefix when that is unambiguous; within one stand the shortest name wins, so `L7E` means MSL7E or LWCL7E (listed), not MSLL7E. 7 new tests (128 in all). Checked in the running app, desktop and phone size, St James' Park and the default venue: exact seats (MS-L7A A 1, `l4x` A 139, default 104 row 5 seat 7), past the end of a row (LWC-L7E S 398 shows 336, LS-L7M N 566 shows 464, LWCL7A N 1 shows 217, default seat 999 shows 21), every error message, the note clearing when the seat changes, Enter and Tab in the form, no console errors. The phone check found the note hidden once the panel folds away for the seat view, so it now also shows over the view and in the folded panel's summary. WebKit and Firefox smoke tests 8 of 8 |
| 2026-12-27 | First real phone (iPhone 17, Brave) | The app ran at a steady 30 fps on Low and High, day and evening, without getting hot. It was in Low Power Mode (yellow battery icon). It still read 30 on the first reload after switching that off, but a timed test soon after held 60 fps on both Low and High (section 8). Five faults found and fixed. **Pinch** did nothing in seat view: it now changes the field of view (60–100°, like the slider), and a two-finger tap no longer counts as a tap on a seat. **Typing** in the ticket form zoomed the page in, because the fields' text was under 16 px; touch screens now get 16 px, and the keyboard closes on "Show my view". **On its side** the phone kept the stacked upright layout, leaving about 190 px for the view: the top bar is now one line and the panel sits beside the view, folding to a strip (about 270 px). **The page was taller than the screen** (973 px in WebKit at phone size, 241 px on a desktop) because a hidden label in the price list escaped the panel, so the page could slide and cut off the title; the smoke test now checks for this. **Blurred for nothing:** at the 30 fps cap, High dropped to 47% resolution without gaining a frame; at a steady 30 fps the lowest resolution is now tried once for about 2.5 s, and full resolution comes back if the rate doesn't move. 140 tests. WebKit and Firefox smoke tests 8 of 8, and the fixes were confirmed on the phone |
| 2026-12-27 | Ticket lookup: shifted blocks placed in proportion | The first version showed the nearest number in the row and claimed that was the real seat's side of the block. It isn't where a whole block's numbers are shifted: real LS-L7M is 532–566 and the model's row N is 442–464, so every ticket there landed on seat 464, up to 11 m from the real place, with a note calling it close. A new config option, `ticketSeats`, holds the real number range of a block, and the lookup places the seat in proportion along the row (532, 549 and 566 now show 442, 453 and 464). Set for 34 St James' Park blocks: Level 7 from Milburn F round to Leazes M, and the East Stand's front blocks. 11 come from fan photo tags near both ends of the block; the other 23 are filled in from their neighbours and marked as estimates in the note. The seats and their numbers are unchanged. Tests place 97 Level 7 tags and check each lands within 6% of its share of the row; the ranges were read off the same tags, so that checks the placing, not the ranges. Tags left out because their number belongs to another block: LWC-L7E L339, LS-L7H A380 and X73, LS-L7K B454, C450 and V546, LWC-L7B WC35. 133 tests |
| 2026-12-20 | St James' Park Level 7 corner checked, model unchanged | The Level 7 tags on A View From My Seat were re-read (119 tags across 31 blocks; the site's bot check was passed by hand). Milburn Level 7 fits within about 10 seats, but the Leazes West Corner holds about 120 seats a row in LL7 and 173 in L7 against the model's 65-75 and 80-135, and the Leazes End about 162 a row, more than its 78 m straight can hold at 0.5 m (about 144). So the real numbering skips or the seats there are narrower. Setting the corner's Level 7 back was tried in memory: with no overhang the corner matches the tags (about 125 and 160 a row, capacity 53,226), but a corner has one cross-section all along, so its Level 7 would start 16 m behind the stands either side and sit about 10 m lower at the same distance out. A square corner gave 53,581 seats and still too few in LL7. Nothing was applied: a smooth join needs a corner cross-section that changes along its length, and better evidence (a corner photo or plan) should come first. Details in `docs/research/st-james-park.md` |

Mid-project the files moved from a temporary workspace into `C:\Users\berni\stadium project`. The stylesheet had to be copied across by hand, and the dev server had to be started from the new folder by hand because the preview tool kept using the old one.

---

## 8. Verification results

### Geometry and sightlines (every seat, scripted)
- Seat-view eye: exactly 1.2 m above its floor, at least 5.3 m below the roof.
- Front row: at least 6.7 m from the pitch (corners), 8 m along the sidelines, 9 m behind the goals.
- **Sightline over the head in front:** minimum 84 mm, median 115 mm, 0 seats below 60 mm. Guidance treats 60 mm as acceptable, 90 mm as good and 120 mm as excellent.
- **Before fixes:** with a constant 20° lower-tier rake, the median was 35 mm and the worst −168 mm, so many fans could not see the near touchline. A 22 m corner radius also put the corner front row 2.9 m from the corner flag. Both were fixed: step heights solved from a 90 mm target, and a 14 m corner radius.

### Camera never inside the building
- 240 animated flights, 11,223 frames checked against the stands, roof and concourse: 0 violations.
- 96 tests forcing the orbit camera low into the building: 0 violations.
- **Clearance from the real triangles (St James' Park):** the old clearance, worked out from each stand's cross-section, was never below the building, but at 958 points of a 0.5 m grid it was within 1 m sideways of something higher: up to 2.7 m below a roof front edge or rib right next to the camera, close enough for the 1 m near plane to cut into it. The clearance built from the meshes has none: every grid point is at least 2.87 m above everything within 1 m. It takes 50–100 ms to build at load. Tests check made-up shapes (a block, a slab overhead, instanced copies) and every vertex of the St James' Park model, and its surroundings 0.9 m out.
- **Flights after the change:** 1,980 flights in and out of every St James' Park section (front, middle and back row, both end seats), 142,560 frame steps, raycast against the real triangles: 0 hits.

### Handrails, vomitories and the players' tunnel
- **No seat inside a gap:** every seat in every row the openings cut is outside the opening and its walls; every row keeps seats (test).
- **Headroom:** the row behind each mouth is at least 2.55 m above a vomitory's floor and 2.95 m above the players' tunnel's; a vomitory too far back for that is refused with a message (tests).
- **Aisles:** the stairs stop at each of the default stadium's 7 vomitories after 8 rows and start again behind it; only the run reaching the top gets the tunnel mouth at the top (test).
- **Handrails:** only aisles steeper than 25° get them; no rail top more than 1.1 m above the highest tread (tests, four-stands venue, which has both kinds).
- **Camera clearance** is built with the new walls, rails and canopy included; the St James' Park vertex check still finds every point at least 2.5 m under the clearance.
- **Flights after the change:** in and out of every section (front, middle and back row, both end seats) and of every seat within 1 m of an opening's side in its rows or the rows in front and behind, raycast each frame against the real triangles, walls, rails and canopy included. Default stadium: 1,784 flights (172 seats beside the 7 vomitories and the players' tunnel), 128,448 frame steps, 0 hits. St James' Park: 2,012 flights (16 beside the players' tunnel), 144,864 frame steps, 0 hits.
- **Looked at:** the players' tunnel in both the default stadium and St James' Park (between the dugouts, boards stopping for the canopy), a vomitory from the pitch, and the seat view from beside one; no console errors.

### Buildings round St James' Park (switched off since 2026-12-09)
- **Placed from OSM:** the stadium relation's inner ring is a 118.7 × 75.7 m rectangle, the 105 × 68 m pitch plus the 6.85 m end and 3.85 m side gaps the venue config already uses, so its centre is the model's origin and its long side (bearing 330.2°, towards the Leazes End) the model's X axis. Leazes Terrace then lands about 5 m behind the East Stand's outer wall, as on the map.
- **Clear of the stadium:** every point along every kept building's outline is at least 1 m outside the outer walls (test); 142 of 143 kept.
- **Mesh:** walls face out of each building and into courtyards, whichever way OSM runs the rings; roofs cover the footprint less its courtyards (tests). 2,755 triangles in one mesh.
- **Camera clearance:** the buildings get their own 2 m grid (the stadium keeps 0.5 m). Over the middle of each of the five tallest (32–50 m) the lowest the free camera may go is 6 m above the roof.
- **Flights:** in and out of every St James' Park section (front, middle and back row, both end seats) and every seat beside the players' tunnel, raycast each frame against the real triangles with the buildings included: 2,012 flights, 144,864 frame steps, 0 hits.
- **Looked at:** overview by day and evening (the blocks darken with the stadium's outside); no console errors.

### St James' Park
- **Photo fits:** camera position and angles fitted to pitch-marking pixels in fan photos.
  - Leazes Level 7 row F: the photo fit put the camera 92.6 m from the centre spot, eye 27.94 m up. Real L7 row F is the 14th row of Level 7 (behind 3 L6 and 5 LL7 rows); the model puts it at 92.6 m, eye 28.06 m.
  - Gallowgate roof front edge: within 1 px of the photo.
  - Gallowgate block GS-Q row A: fits a model seat in the Gallowgate–Milburn corner to 3.6 px (27.9 px before the square corners). Measured with square corners; not re-checked since the corners were rounded.
- **Capacity:** model 51,826; the club gives 52,719 (August 2026). It was 52,645 with square corners; rounding them took about 3,500 seats (49,118), and running the straights the inner edge's full length (a 0.5 m front-row radius in the corners instead of 6 m) gave 2,700 back. Most of the rest is Level 7 round the Milburn–Leazes corner, which fits fewer seats in each row than the real one (see below). The model has no executive box levels or media seats.
- **Blocks:** every block on the club's map is present once, in the map's order; tests pin the Milburn lower order (no L1E at the tunnel), the away end and the singing section beside it.
- **Rows and seat numbers (fan photo tags):** each band has the rows the tags show, where the stand's shape allows, and tests pin the lettering (no I or O; Leazes L1 running on from FF to GG). Model seat numbers land close to the tags in most blocks: Leazes L1F 116–138 (tag 113), L2Q 77–95 (tags 72–91), Milburn L1D 82–108 (tags 75–91), Milburn L7G 163–189 at row F (tags 174–199). Of 78 tagged blocks, 26 have every tag inside the model's range (17 with a 6 m front-row radius). Level 7 still runs short round the Milburn–Leazes corner: Leazes West Corner L7E 281–351 (tags 339–398) and, by the Leazes End, L7M 422–444 at row F against tags of 532–566, about 21% short. The model fits about 90 seats in a row of the corner's Level 7, the tags about 145. Re-reading all the Level 7 tags (2026-12-20) put the corner nearer 120 a row in LL7 and 173 in L7, and the Leazes End at about 162, more than its straight holds at 0.5 m (see section 9). With square corners and a 6 m radius it was about 15% short there, and 25% with round corners and a 6 m radius. The East Stand's front blocks now run a little long (ES-F 181–216 against tags of 145–181): the real stand is shorter than the pitch-long straight.
- **Level 7 height:** a fan in LS-L7H counts 186 steps up to row W, roughly 33–35 m; the model's row W is 35.3 m above the pitch (the old 46-row tier put it about 46 m up).
- **East Stand and Gallowgate West Corner:** the East Stand has its 37 tagged rows (A–F to R, H–M to W) in the 29 m OSM depth, at 0.76 m a row; the Gallowgate West Corner's back blocks stop at row Y, with The Rooftops behind them under a roof level with the Gallowgate End's.
- **Shape that doesn't match yet:** Milburn L4 tags reach QQ (15) against 13 modelled. The GS-Q row A photo fitted a seat in the model's Gallowgate–Milburn corner; the club map puts block Q in the Gallowgate End right next to that corner.
- **Camera flights:** square corners 0 hits in 1,004 flights; round corners (2026-12-09) 0 hits in 712 flights (51,264 frame steps), in and out of the front, middle and back row (both ends and the middle seat) of every corner section; overhang 0 hits in 930 flights across every section, plus 552 flights from the rows under a deliberately low overhang. Every frame-to-frame segment is raycast against the real triangles. Scoreboards and dugouts: 0 hits in 840 flights (in and out of 420 seats, including every third seat in the six Milburn rows behind the dugouts), each frame step tested against the objects' bounding boxes.
- **Sightlines per stand** (clearance over the head in front to the nearest point of the pitch, median):

  | Stand | Lower | Upper |
  |---|---|---|
  | Milburn | 20 mm | −25 mm |
  | Leazes | 45 mm | 0 mm |
  | Leazes West Corner | 90 mm | 91 mm |
  | East | 60 mm | — |
  | Gallowgate | 42 mm | 38 mm |

  The Milburn/Leazes lower tier is designed for 20 mm, not 60. With Level 7 fixed by the photo, a 60 mm lower tier would rise above Level 7's front edge, and about 4,500 seats under it would lose the far side of the pitch; at 20 mm, 120 seats come within 2° of losing it. Under Level 7 (9,712 seats) you can see at least 6.5° below level and typically 12–22° above it. Level 7 is at the 35° rake cap; it is better than before the re-fit (Milburn −108, Leazes −80 mm) because it is shorter and further forward.
- **View notes** (clearance over the nearest head in front, to the nearest point of the pitch, every seat, with round corners and a 0.5 m front-row radius): 6,797 seats below 0 mm, 35,463 at 0–60, 7,000 at 60–90, 1,281 at 90–120 and 1,285 at 120 mm or more. The negative ones: 6,048 in Milburn Level 7, 439 in the Leazes West Corner's Level 7, 140 in Leazes Level 7 and 170 in the Gallowgate upper tier and its Milburn corner. With round corners and a 6 m radius: 8,574 below 0, 2,878 of them in the Leazes West Corner's Level 7. With square corners (after the row re-fit) it was 6,441 below 0 and 7,170 at 120 mm or more: looking diagonally across a square corner's rows flattered those seats, and the Leazes West Corner's Level 7 had 729 below 0. Before the row re-fit: 17,821 below 0. The default stadium has every seat at 60 mm or more.
- **Screens with the club's blocks:** 196 camera flights, in and out of the front and back row of every Gallowgate, Gallowgate-corner and Leazes upper section, 14,032 frame steps against the three screens' bounding boxes (plus 0.3 m): 0 hits.
- **Screens (2026–27 positions):** 344 camera flights, in and out of the front and back row of every section, 49,055 frame steps tested against the three screens' bounding boxes (plus 0.3 m): 0 hits.
- **Per-seat prices:** with the price filter at 150 to 170 euros, the legend count (1,441 free seats) matches a seat-by-seat count, and no seat outside that window can be selected.
- **Camera flights after the row re-fit:** 1,344 flights in and out of the front, middle and back row (both end seats) of every Milburn, Leazes West Corner and Leazes section, 96,768 frame steps raycast against the real triangles. Two hit a stray tunnel mouth where the Leazes lower tier meets the Leazes East Corner (see history); after the fix, 600 flights over every Leazes and Leazes East Corner section (43,200 frame steps) hit nothing. After the East Stand and Gallowgate West Corner re-fit, 384 flights over the East Stand and three changed corners (27,648 frame steps) hit nothing.
- **Not checkable yet:** the size of the upper-tier overhang (no photo or plan shows it; the photo fit and the row counts put it at about 16 m), and the East Stand and Milburn lower tier against photos.

### Performance (Intel Iris Xe, 60 Hz, Chromium, visible window)

| Window | High | Low |
|---|---|---|
| 1280×800 | 60 fps in every view, full resolution | 60 fps |
| 1920×1080 | 60 fps (adaptive resolution in upper-tier views) | 60 fps |
| 2560×1440 | 60 fps, settles at 0.7× resolution in about 13 s | — |
| 3840×2160 (4K) | about 53 fps in upper-tier views at the 1080p-sharpness floor | 60 fps |
| High-DPI loads (1.5× pixel ratio at 1440×900 and 1920×1080) | 60 fps | — |

Camera flights and switching settings held 60 fps with no hitch.

Early measurements taken while the browser pane was hidden were discarded: the browser throttled the hidden page to between 2 and 30 frames per second.

### Phone-sized check (emulated, St James' Park, 2026-12-03)
Chromium's phone emulation (375×812, Pixel 8 user agent, touch) on the same laptop. It reproduces a phone's screen size, touch detection and layout, not a phone's GPU or CPU, so the numbers show where the cost is rather than what a phone will do.
- **Starts on Low**, with the 3D view above the bottom sheet (375×382 in the overview, 375×690 in a seat view).
- **Download:** about 570 KB gzipped (JS 185 KB, seat data 358 KB, tickets 26 KB).
- **Start-up work** on this laptop: about 0.4 s (crowd 113 ms, camera clearance 134 ms plus 21 ms for the surrounding buildings, seats 39 ms, seat data 56 ms). Phones are typically 3–5× slower.
- **Where the frame goes:** every one of the 52,645 seats is drawn in every view, so seats were about two thirds of the triangles (180k–230k of 285k–350k) and about 140 of 100–400 draw calls; the crowd adds about 135 calls but few triangles on Low. A tiny phone canvas made pixels cheap, except that the four floodlight spotlights, at 0 by day, were still worked out for every pixel: hiding them cut the frame by 19% at 1× and 29% at 2× pixel ratio.
- **Changes:** on Low, far seats are 2-triangle cards and the detailed chair is kept within 35 m (was 70 m); the spotlights are hidden by day at every quality; the evening materials are compiled in the background (first switch to evening 390 ms → 41 ms; the background compile takes about 66 ms once, when the page is idle).
- **Result:** triangles down 18–30% per view (overview 285k → 220k, Level 7 back row 350k → 244k). The heaviest view (Level 7 back row) went from 11.5 to 9.8 ms a frame at 1× pixel ratio and from 19.1 to 12.5 ms at 2×, measured on this GPU with each frame forced to finish. Far seats as cards look the same as chairs at phone size (screenshots compared), lit to match the backrest a chair mostly shows.
- **iPhone 17, Brave (2026-12-27):** a timed test in a seat view (LS-L7M row N, upright) with Low Power Mode off held 60 fps on Low and on High, High at its full resolution (603×838 pixels), with about 5 ms of script a frame, so there is room to spare. In Low Power Mode it ran at 30 fps on both, day and evening, with no heat and no slowing down. One reload just after switching the mode off still read 30, not explained; the app's own readout showed 60 when checked again later.
- **Still to do on real phones:** a mid-range Android, and Safari itself.

### WebKit (Safari's engine), 2026-12-04
`npm run test:webkit` drives Playwright's WebKit build (27.2 here) through each venue at desktop size (1280×800) and as an iPhone 13 (touch, 3× pixel ratio): load, read a drawn frame back from WebGL (context alive, more than 30 colours, pitch green in the overview), open a seat view from a shared `#S-...` link, switch to evening and back, flip Low/High, return to the overview, and fail on any page or console error. Screenshots of each step go into the report.
- **Windows (this laptop):** 4 of 4 pass (about 50 s). The screenshots show the stands, crowd, buildings and evening lighting drawn correctly. Frame rates there mean nothing: headless WebKit on Windows draws in software.
- **CI:** the same test runs on a macOS runner; the report and screenshots are kept as the `webkit-report` artifact.
- **Found and fixed:** `THREE.Clock` is deprecated in three 0.187 and warned on every load (in every browser); replaced with `THREE.Timer`.
- **Not covered:** Safari itself (its graphics stack differs from Playwright's WebKit builds), real iPhones and iPads, touch gestures beyond taps.

### Firefox, 2026-12-04
`npm run test:firefox` runs the same test in Playwright's Firefox build (159.0 here, about 350 MB unpacked) at desktop size (1280×800) and in a phone-sized touch window (390×844; Firefox can't emulate a phone's pixel ratio or user agent, so this checks the small layout and the Low start, not a phone browser). WebGL is forced on, since headless Firefox may refuse it on a machine without a GPU.
- **Windows (this laptop):** 4 of 4 pass (about 1.5 min), and again on three repeat runs. The screenshots match WebKit's. Headless Firefox drew through ANGLE on the laptop's Intel GPU at about 12 fps on St James' Park High, with odd frames up to 2 s; fine for a smoke test, not a speed measure.
- **CI:** runs on a Linux runner in a virtual display (`xvfb-run`, headed), where Mesa's llvmpipe draws WebGL in software: 160–180 ms a frame at phone size, about 450 ms at 1280×800; 4 of 4 pass in 2.8 min. Headless Firefox there failed at once (most likely no WebGL), and on the macOS runner ("Apple M1") it drew at 3.5–8.4 s a frame, so desktop tests timed out. As a frame can take that long, the test finishes a camera flight directly if it hasn't landed after 20 s (a flight moves on at most 0.1 s per frame), and CI allows 5 minutes a test. In CI the test reports the WebGL renderer and time per frame, and Playwright's `github` reporter any failures, as annotations on the run, readable without signing in. The report is kept as the `firefox-report` artifact.
- **Found and fixed (in the test):** each Day/Evening and Low/High switch is a transparent radio laid over its label, and Firefox reports the radio, not the label, as what is under the pointer, so clicking the label text timed out. The test now checks the radio itself; the page was fine.
- **Open:** WebKit and then Firefox in one Playwright run sometimes failed on St James' Park (a refused connection to its dev server once, flights slow enough to time out twice), though each browser passes on its own, also run straight after the other. Not pinned down; `npm run test:browsers` runs them one after the other as separate runs, and CI runs them as separate jobs.
- **Not covered:** Firefox for Android, and Firefox's own GPU path on other machines (only ANGLE on Intel here).

### Keyboard and accessibility
- Logical tab order, visible focus everywhere, clean accessible names for every control.
- Picking a seat fully by keyboard works.
- **Fixed:** Esc didn't work while focus was in a dropdown, and focus was lost after leaving a seat view.

### Colour contrast
- 94 text styles measured: 0 failures at WCAG AA, including text over the 3D view tested against both a white and a black scene behind.
- **Fixed:** category letters on the patterned badges could sit on a pattern line (worst 3.4:1). They now sit on a solid disc: 5.4–9.3:1.

### Screenshots

| | |
|---|---|
| Lower tier, corner (110 R6) | ![](docs/screenshots/seat-lower-corner-110-R06.jpg) |
| Upper tier, sideline (324 R14) | ![](docs/screenshots/seat-upper-sideline-324-R14.jpg) |
| Upper back row under the roof (324 R22) | ![](docs/screenshots/seat-upper-back-row-324-R22-roof.jpg) |
| Evening | ![](docs/screenshots/seat-upper-back-row-324-R22-evening.jpg) |
| Phone | ![](docs/screenshots/mobile-seat-view.jpg) |

---

## 9. Known limitations

**Model**
- A rectangle with round or square corners; each stand is one straight piece. No corner gaps between stands.
- Rows have constant depth.
- Vomitories are placed by a rule (every other aisle of the straight stands by default, from a configured row), not surveyed. Curved corners get none, and upper tiers only get them if their config asks. Handrails go only down aisles steeper than 25°.
- **Buildings round St James' Park:** switched off, so only the stadium is shown; `exterior: { surroundings: stJamesParkSurroundings }` in the venue config brings them back. When on: OSM footprints as flat-roofed blocks, no pitched roofs or windows. Most heights are guesses: OSM gives a height or storey count for only 32 of the 195 footprints fetched, so the rest are set by type (homes 7.5 m, flats 15 m, others 10 m, sheds 3.5 m). All of them stand clear of the model's walls since the corners were rounded; with square corners one stood 3.5 m into the Milburn–Leazes corner and was left out. The paved apron still runs out to a common edge, so a few buildings stand on it.
- Scoreboard and dugout positions are generic defaults (end stands, north touchline), not surveyed. St James' Park: dugouts on the Milburn side match published guides. Its screens are on the Gallowgate End (club minutes), Strawberry Corner and Leazes End (press reports); where along each stand and how big is not known, and the minutes say the Gallowgate screen faces "outward", which is modelled as facing the pitch. The club's four smaller in-bowl replay screens (August 2026) are not modelled.
- Sightline checks assume everyone's eye is 1.2 m above their floor and aim at the nearest point of the pitch. Tall people and standing fans are not modelled.
- **St James' Park:** the box levels between its tiers are not modelled, the overhang is an estimate, and row counts are the furthest-back rows fan photos show (the real count can be a little higher). The East Stand's 0.76 m rows are an estimate to fit its 37 rows into the OSM depth; The Rooftops behind the Gallowgate West Corner is an enclosed box, not modelled inside. The Milburn L2 and L4 lettering is a guess (tags mix single and doubled letters). The Leazes West Corner's lower tier starts 12 rows back, behind a front wall, because it has no L1 blocks; that is inferred, not seen. The corners are round about the corner of the stands' inner edge, as the OSM outer wall shows, with a 0.5 m front-row radius, so their first few rows hold only a seat or two per block. Each corner has the cross-section of the stand next to it; the real corners' rows may differ. Level 7 round the Milburn–Leazes corner holds 65–75 seats a row in LL7 and 80–135 in L7, against about 120 and 173 in the tags (re-read 2026-12-20); the tags also put about 162 a row on the Leazes straight, more than 0.5 m seats allow, so the real numbering is not a plain count. Each corner piece has one cross-section all along, so the corner's Level 7 cannot be set back on its own without a step at both ends. The East Stand's front blocks run a little long.
- With `shell: null` (a real venue's own building model), the camera stays out of whatever meshes are passed to `buildClearance`; a loaded model has to be added to that list. Floodlight positions still come from `shell`.

**Visuals**
- **Crowd:** low-poly box torsos with simple heads, seated and still. Kits are flat colours or vertical stripes only (no hoops, sleeves or badges).
- **Evening lights:** faked with one overhead light plus four spotlights; only the overhead light casts shadows.
- **Shadows:** soft but coarse, about 15 cm per shadow pixel.
- **Large windows:** the image gets softer there, because resolution is lowered to keep the frame rate.

**Seat view**
- Portrait phones use a wide vertical FOV (up to 105°), which adds some edge distortion.

**Ticketing**
- Mock prices follow a simple row-and-position rule, not a real club's price list.
- Mock availability and no checkout. "Your seat" lasts only for the session.

**Untested**
- real displays faster than 60 Hz (the controller is tested only against a simulated 144 Hz display and GPU)
- other GPUs
- real high-DPI monitors (only emulated)
- Firefox and Safari themselves: only Playwright's Firefox and WebKit builds are tested (on Windows here; WebKit on macOS and Firefox on Linux in CI)
- Android phones
- an actual screen reader

---

## 10. Commercial assessment

Honest view from a big club's side, given during the project.

**As it stands: no.** It is a strong prototype, but a club pays for a preview of *its own* stadium, wired into *its own* ticketing. Neither exists yet.

**Where a club would pay:**
- **New stadium or major renovation:** selling seats before the stand exists, the strongest case.
- **Hospitality and premium seating:** high-value sales where the view justifies the price.
- **Seat moves, upgrades and official resale:** fewer complaints and refunds.

Sold-out regular seats at top clubs gain little, because demand already exceeds supply.

**Competition:** 360° photos per section (cheap, photo-real) and free fan seat-photo sites. 3D wins on covering every seat and on stands that are not built yet.

**What a club would require before buying:**
1. An accurate model of its own stadium, built from architects' drawings or a laser scan, and checked against photos from real seats.
2. Live availability and checkout through its existing ticketing system.
3. Good performance on cheap Android phones over 4G.
4. Reliability when tickets go on sale and traffic spikes.
5. Compliance:
   - the European Accessibility Act
   - GDPR
   - a penetration test
   - an outside accessibility audit
6. The club's branding, with room for sponsors.
7. Proof it works, such as an A/B test on conversion or complaints.
8. A support contract and a price that beats photography.

**Where the value is:** the 3D viewer itself is easy to copy. The defensible parts are accurate venue models and ticketing integrations. The realistic route to market:
- clubs building or renovating stadiums, or
- a partnership with a ticketing platform (Ticketmaster, Eventim, SECUTIX and similar),

rather than selling a standalone viewer to top clubs.

---

## 11. Suggested next steps

**Current roadmap**
1. More photo checks: East Stand (its height and row depth), Milburn lower tier, and a Leazes West Corner lower-tier photo to confirm its set-back front.
2. St James' Park Level 7 round the Milburn–Leazes corner: the tags (re-read 2026-12-20) want about 1.6 times the model's seats a row, which a corner with no overhang would give, but only with a cross-section that changes along the corner so it still joins the stands either side. First find a photo from the corner's front Level 7 rows or a plan to show the real tier is set back. Also the Milburn L2/L4 lettering, from more tagged photos.
3. Ticket lookup (done 2026-12-20, placed in proportion since 2026-12-27): 23 of the 34 real block ranges are estimates. More tagged photos near the ends of the Leazes West Corner, Leazes LL7 and East Stand A–E blocks would firm them up.

**To make it a product**
1. Model one real stadium end to end, from a CAD/CSV export or a laser scan, and compare the seat views with photos taken from real seats. (St James' Park is a first step from public data.)
2. Build an adapter for one ticketing platform's API: live availability, holds and a hand-off to checkout.
3. Test on real phones (mid-range Android, iPhone) and in Safari and Firefox themselves (their engines pass a smoke test). Low has had a first pass from an emulated phone (section 8, "Phone-sized check"); real devices may show more to tune.
4. Commission an outside accessibility audit and screen-reader testing.
5. Add privacy-respecting analytics (seat previews leading to purchases) to support an A/B test.


---

## 12. File index

| Path | Purpose |
|---|---|
| [README.md](README.md) | Run instructions, controls, config and data reference, real-stadium guide |
| [PROJECT.md](PROJECT.md) | This document |
| [BUSINESS_PLAN.md](BUSINESS_PLAN.md) | Draft plan for taking this to market, including what ticketing platforms need |
| [docs/VERIFICATION.md](docs/VERIFICATION.md) | Full test data: geometry, flights, performance, keyboard, contrast |
| [docs/screenshots/](docs/screenshots/) | Overview, seat views (day and evening), section view, phone layout |
| [LICENSE](LICENSE) | MIT licence |
| [src/config/index.ts](src/config/index.ts) | Named configs (`default`, `four-stands`, `st-james-park`) |
| [src/config/stadiumConfig.ts](src/config/stadiumConfig.ts) | Default generic stadium |
| [src/config/venues/stJamesPark.ts](src/config/venues/stJamesPark.ts) | St James' Park (approximate; ODbL) |
| [src/config/venues/stJamesParkSurroundings.ts](src/config/venues/stJamesParkSurroundings.ts) | Buildings round St James' Park (generated; ODbL; not shown unless the venue config turns them on) |
| [scripts/osm-surroundings.mjs](scripts/osm-surroundings.mjs) | Turns an Overpass answer into those buildings |
| [plugins/stadiumDataPlugin.ts](plugins/stadiumDataPlugin.ts) | Generates the data files at startup |
| [e2e/smoke.e2e.ts](e2e/smoke.e2e.ts), [playwright.config.ts](playwright.config.ts) | Browser smoke test in WebKit and Firefox (`npm run test:webkit`, `npm run test:firefox`) |
| [src/data/](src/data/) | Generators, loaders, types, seat IDs |
| [src/scene/](src/scene/) | Everything drawn in 3D, plus quality and adaptive resolution |
| [src/camera/cameraController.ts](src/camera/cameraController.ts) | Orbit, section and seat views, flights |
| [src/interaction/](src/interaction/) | Picking, pointer and keyboard input |
| [src/state/](src/state/) | Store and actions |
| [src/ui/](src/ui/) | Panel, legend, overlay, tooltip, HUD, styles |
| [public/data/](public/data/) | Generated `stadium.json` and `tickets.json` |
