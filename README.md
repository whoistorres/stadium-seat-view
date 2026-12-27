# Stadium Seat View

An interactive 3D soccer stadium where fans can preview the view from any seat before buying a ticket.

- Procedural three-tier bowl: 120 sections (101–140, 201–240, 301–340), 54,244 seats, cantilevered roof
- Rows are raked from a sightline target, so every seat sees the near touchline over the heads in front
- Orbit overview → click a section → click a seat → animated fly-in to a first-person seat view
- Mock ticketing: four price zones with per-seat prices, sold seats, category and price filters, "Select seat"
- Day / evening lighting, crowd on sold seats in team colours (with an away end), Low / High quality, desktop and mobile layouts
- Stadium details: aisle stairs leading up to tunnel mouths, handrails down steep aisles, tunnel mouths (vomitories) coming up through the lower tier, a players' tunnel with its canopy, scoreboards, team dugouts

Stack: Vite + TypeScript + Three.js. Plain DOM/CSS for the UI, no other runtime libraries, no backend.

| Overview | Lower tier, corner (110 R6) | Upper tier, sideline (324 R14) |
|---|---|---|
| ![Overview](docs/screenshots/orbit.jpg) | ![Lower corner](docs/screenshots/seat-lower-corner-110-R06.jpg) | ![Upper sideline](docs/screenshots/seat-upper-sideline-324-R14.jpg) |
| **Upper back row under the roof (324 R22)** | **Evening** | **Phone** |
| ![Back row](docs/screenshots/seat-upper-back-row-324-R22-roof.jpg) | ![Evening](docs/screenshots/seat-upper-back-row-324-R22-evening.jpg) | ![Mobile](docs/screenshots/mobile-seat-view.jpg) |

---

## Run it

Requires Node.js 20 or newer (developed on Node 24).

```bash
npm install
npm run dev          # http://localhost:5173
```

Other scripts:

| Command | What it does |
|---|---|
| `npm run build` | Type-checks, then builds a static site into `dist/` |
| `npm run preview` | Serves `dist/` locally |
| `npm run typecheck` | `tsc --noEmit` only |
| `npm test` | Runs the tests in `tests/` once (Vitest) |
| `npm run test:webkit` | Smoke test in WebKit, Safari's engine (Playwright, `e2e/`): both venues load and draw, a shared seat link opens its view, day/evening and Low/High work, no page errors; desktop and iPhone sizes. Needs `npx playwright install webkit` once (about 180 MB unpacked) |
| `npm run test:firefox` | The same smoke test in Firefox, at desktop size and in a phone-sized touch window. Needs `npx playwright install firefox` once (about 350 MB unpacked) |
| `npm run test:browsers` | Both, one after the other |

GitHub Actions runs the type check, the tests and a build on every push to `main` and every pull request, and fails if the build would change the committed `public/data` files (a config edited without regenerating them). Two more jobs run the smoke test: WebKit on macOS, the closest to Safari that CI offers, and Firefox on Linux (in a virtual display: headless Firefox failed there, most likely for want of WebGL). Each keeps its report and screenshots as an artifact (`webkit-report`, `firefox-report`).

The site is fully static: `dist/` can be hosted on any file server or CDN.

Every time the dev server or a build starts, `public/data/stadium.json` and `public/data/tickets.json` are regenerated from [`src/config/stadiumConfig.ts`](src/config/stadiumConfig.ts) (see [Plugging in a real stadium](#plugging-in-a-real-stadium) to stop that).

A seat can be linked directly: `http://localhost:5173/#S-214-R12-N07` opens that seat's view.

## Controls

| | Mouse / keyboard | Touch |
|---|---|---|
| Rotate / zoom / pan (overview) | drag / wheel / right-drag | one finger / pinch / two fingers |
| Zoom into a section | click it | tap it |
| Open a seat view | click a seat | tap a seat |
| Look around (seat view) | drag, or <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>; <kbd>R</kbd> recentres | drag |
| Look at the nearest part of the pitch (default) or the centre spot | Centre spot button or <kbd>C</kbd> | Centre spot button |
| Field of view (60–100°) | slider, wheel, <kbd>+</kbd> / <kbd>−</kbd> | slider or pinch |
| Adjacent seat | <kbd>←</kbd> <kbd>→</kbd> seat, <kbd>↑</kbd> <kbd>↓</kbd> row behind / in front | on-screen arrows |
| Back to overview | <kbd>Esc</kbd> or the Back button | Back button |

Everything is also reachable without the 3D view: the Section / Row / Seat dropdowns in the side panel (bottom sheet on phones) select any seat. Above them, **Your ticket** takes the section, row and seat printed on a real ticket (for example `LWC-L7E`, `S`, `398`) and flies to that seat; where the model numbers the block differently from the real stand, it places the seat by the block's real numbers (`ticketSeats` in the config), or shows the nearest number in the row if those aren't known, and says so.

## Project layout

```
plugins/stadiumDataPlugin.ts   Vite plugin: config -> data at startup (default: public/data/*.json; others: served from memory)
scripts/osm-surroundings.mjs   OpenStreetMap buildings -> St James' Park's surroundings (run by hand; see its header)
src/
  config/
    stadiumConfig.ts           Default stadium: all dimensions (the only file to edit for a different bowl)
    index.ts                   Named configs that STADIUM_CONFIG can pick from
    examples/fourStands.ts     Example of per-stand overrides
    venues/                    Real venues (St James' Park; the buildings round it are kept but switched off)
  data/
    types.ts                   StadiumConfig, StadiumData, TicketData types
    generateStadium.ts         config -> StadiumData (pure, deterministic, no three.js)
    generateTickets.ts         StadiumData -> mock TicketData (seeded)
    bowlPath.ts                bowl geometry (round or square corners) shared by generator and renderer
    openings.ts                where the players' tunnel and vomitories cut through the seats
    surroundings.ts            which nearby buildings stand clear of the stadium
    loadData.ts                fetch + validate stadium.json, seat indexing, neighbour search
    tickets.ts                 fetch + validate tickets.json, availability lookups
    seatId.ts                  "S-214-R12-N07" format/parse
    ticketLookup.ts            real ticket (section, row, seat) -> model seat
  state/store.ts, actions.ts   Tiny pub/sub store; every user intent goes through actions
  camera/cameraController.ts   Orbit mode, seat view, animated flights
  interaction/                 Picking (section proxies + seat raycast), pointer, keyboard
  scene/                       Pitch, stands, seats, roof, crowd, labels, lighting, quality;
                               clearance.ts (how low the free camera may go, from the built meshes),
                               openings.ts (players' tunnel, vomitories), rails.ts (handrails),
                               surroundings.ts (nearby buildings)
  ui/                          Panel, legend/filters, overlay, tooltip, HUD, styles
```

## Stadium config

[`src/config/stadiumConfig.ts`](src/config/stadiumConfig.ts):

| Field | Meaning |
|---|---|
| `pitch.length`, `pitch.width` | Playing area in metres (105 × 68) |
| `pitch.runoffSide`, `pitch.runoffEnd` | Distance from touchline / goal line to the front row |
| `bowl.cornerRadius` | Radius of the front-row line at the corners. Larger = rounder bowl, but the corner front row also swings in towards the corner flag (14 m keeps it 6.2 m away; 22 m would be 2.9 m) |
| `bowl.corners` | `'round'` (default) or `'square'`. Square corners are filled in: each stand's rows run straight on into the corner and meet the next stand's rows at the diagonal, with an aisle up it. Corner sections split evenly between the two legs, so give square corners an even section count |
| `bowl.seatSpacing` | Centre-to-centre seat width |
| `bowl.sightlines` | `'shared'` (default) or `'stand'`: what each stand's rake is designed for (see *Rake and sightlines*) |
| `bowl.aisleWidth` | Minimum stair aisle between sections |
| `bowl.seatInset` | Seat position measured back from the front edge of its step |
| `bowl.sectionsPerZone` | Sections per sideline, end and corner, per tier |
| `tiers[]` | One entry per tier, any number of them: `id` (rising front to back), `name`, `firstSection` (101, 201…), `rows`, `rowDepth`, `rakeDeg` (minimum rake), `cValue` (sightline target in mm, optional), `setback` (walkway in front; negative hangs this tier out over the back rows of the tier below, with an underside that starts 1 m under its first tread and rises going back at the rake of its first rows; it must clear every row beneath it by 2.4 m), `lift` (height of its first tread above the back row of the tier below; may be negative for a tier hanging out over a tall one), `parapet`, `rowLabels` (optional: `'numbers'` by default, `'letters'` for A–Z then AA, BB…, or an array with every row's label, e.g. to skip I and O), `seatNumbers` (optional, see *Seat numbers*), `vomitories` (optional, see below) |
| `tiers[].vomitories` | Tunnel mouths coming up through this tier's seats from beneath, on the straight stands only: `{ row, every?, width? }`. `row` is the first row the mouth takes (2 or more); it runs back until the rows above clear a 2.2 m mouth with a slab over it, and the config is refused if the tier runs out of rows first. One at every `every`-th aisle (default 2), `width` metres wide between its walls (default 2.2). The seats it takes are left out, so capacity drops. Omit or `null` for none. The default stadium has them from row 9 of the lower tier |
| `roof` | `enabled`, `clearance` above the top row, `cantilever` reach, `slopeDeg` (negative = falls towards the pitch), `thickness` |
| `shellDepth` | Concourse/facade depth behind the top tier |
| `eyeHeight` | Seat-view camera height above the step the seat stands on (1.2 m) |
| `exterior.facade` | Outer wall finish for every stand: `'concrete'` (default, plain grey), `'glass'` (curtain wall with floor bands and mullions, windows lit in the evening), `'panels'` (light cladding with joint lines) or `'brick'`. Drawn in flat colours for the overview |
| `exterior.apron` | Width of the paved apron round the outer walls, metres (default 15; `0` for none) |
| `exterior.surroundings` | Buildings nearby, for context in the overview: `{ use, height, rings }` with `use` one of `'homes'`, `'flats'`, `'work'`, `'shed'` (picks the colours), `height` in metres and `rings` the outline as flat `[x0, z0, x1, z1, ...]` lists in model metres (outer ring, then any courtyards). Drawn as flat-roofed blocks; any that would stand within 1 m of the stadium's outer walls are left out. St James' Park's come from OpenStreetMap via [`scripts/osm-surroundings.mjs`](scripts/osm-surroundings.mjs) |
| `details.scoreboards` | Big screens, each `{ stand, at?, width?, height? }`: the stand it stands on (on the front of its roof, or on its back wall without one), position along it from `0` (left end, as seen sitting in it facing the pitch) to `1` (default `0.5`), and screen size (default 14 × 6 m). Default: one in the middle of each end stand (`E`, `W`); `[]` for none |
| `crowd` | Team colours on the crowd: `home` and `away` lists of kits, each `'#c8102e'` (one colour) or `'#111111/#f2f2f2'` (vertical stripes); list a kit more than once to make it more common. `awaySections` names the away end's sections. About 6 in 10 fans wear a shirt, the rest a dark coat. Omit for a generic mix of colours |
| `ticketSeats` | Real seat numbers by section name, for blocks the model numbers differently: `{ LSL7M: { from: 532, to: 566 } }`, plus `estimated: true` when the ends are a guess. **Your ticket** then places a real seat in proportion along the row, lowest number at the model's lowest. The seats and their numbers don't change |
| `details.dugouts` | Touchline the two team dugouts are on, either side of the halfway line: `'N'` (default), `'S'` or `null` for none. They back onto the advertising boards and are left out if there isn't room |
| `details.playersTunnel` | Players' tunnel at halfway in the stand behind the dugouts, through its first tier's front rows (until the rows above clear a 2.6 m tunnel), with an extendable canopy out towards the touchline. Default `true` when there are dugouts on a straight stand; `false` for none. The seats it takes are left out |
| `stands` | Optional per-stand overrides, see below |

**Per-stand overrides.** The bowl has eight pieces: sidelines `N`, `S`, ends `E`, `W` and corners `NE`, `NW`, `SE`, `SW`. By default every piece gets every tier, the stadium-wide roof and `sectionsPerZone`. `stands` changes that piece by piece:

```ts
stands: {
  S: { tiers: [{ id: 1 }, { id: 3, rows: 18 }] },          // lower + upper tier, no middle tier
  N: { tiers: [{ id: 1, rows: 36, sections: 10 }],         // one big tier, 10 sections
       roof: { ...roof, cantilever: 22 } },
  E: { tiers: [{ id: 1, rows: 20 }, { id: 2 }], roof: null, runoff: 12 },  // no roof, further back
  NE: null,                                                // open corner: no stand at all
}
```

| Field | Meaning |
|---|---|
| `name` | Display name, e.g. "Milburn Stand". The UI shows it instead of "Sideline, North" |
| `tiers` | Tiers in this stand, front to back. Each names a stadium-wide tier by `id` and may change `rows`, `rowDepth`, `rakeDeg`, `cValue`, `setback`, `lift`, `parapet`, `rowLabels`, `seatNumbers`, `vomitories` and `sections`, or name its real blocks with `blocks` (or `bands`, below). Omit for all tiers unchanged |
| `sections` | Sections per tier in this stand (a tier's own `sections` wins) |
| `roof` | This stand's roof, or `null` for none |
| `shellDepth` | Concourse/facade depth behind this stand |
| `runoff` | `N`, `S`, `E`, `W` only: gap from the touchline or goal line to this stand. Different values on opposite sides move the bowl off-centre |
| `corner` | `NE`, `NW`, `SE`, `SW` only: `'round'` or `'square'` for this corner, overriding `bowl.corners` |
| `facade` | This stand's outer wall finish, overriding `exterior.facade` |

**Real block names.** Give a stand's tier a `blocks` list to use the venue's own block names instead of numbers, left to right as seen sitting in that stand facing the pitch. The list sets the section count; in a square corner the first half goes on the leg next to the previous stand. Names must be unique across the stadium and contain no spaces or hyphens (they become part of the seat ID):

```ts
E: { tiers: [{ id: 1, blocks: ['LSL1L', 'LSL1K', 'LSL1J'], rowLabels: 'letters' }, { id: 2 }] },
```

**Bands of blocks.** Where one tier's rows hold several rows of blocks, one behind the other (a band of `L1` blocks in front of a band of `L2` blocks), give the tier `bands` instead, front to back. Each band has its own `rows` and `blocks`; the rows must add up to the tier's. The tier keeps its shape, rake and sightlines: the bands only divide its rows. Row numbers and labels start again in each band; a band can give its own `rowLabels` (for lettering that runs on from the band in front, say GG, HH… behind AA–FF). A lone block in a square corner covers both legs, with an aisle up the diagonal:

```ts
E: { tiers: [{ id: 1, bands: [{ rows: 6, blocks: ['LSL1F', 'LSL1E'] }, { rows: 26, blocks: ['LSL2S', 'LSL2R', 'LSL2Q'] }] }, { id: 2 }] },
```

**Seat numbers.** By default seats are numbered from 1 in each block, left to right as seen sitting in the stand facing the pitch. A tier's `seatNumbers` changes that, stadium-wide or for one stand:

| Field | Meaning |
|---|---|
| `across` | `'block'` (default): numbering starts again in each block. `'stand'`: it runs on along the stand's whole row, block after block |
| `first` | Number of the first seat (default 1) |
| `from` | `'left'` (default) or `'right'`: which end the first seat is at, as seen sitting in the stand facing the pitch |
| `continueFrom` | A neighbouring stand (`'N'`, `'NE'`…) whose numbering this stand carries on, e.g. round a corner: each row starts one after the highest number in the matching row there. Bands are matched from the back of the tier; a band with no match starts at 1. Only on a stand's tier, and not with `first` |

```ts
N: { tiers: [{ id: 1, blocks: ['A', 'B', 'C'], seatNumbers: { across: 'stand', from: 'right', first: 101 } }] },
NE: { tiers: [{ id: 1, blocks: ['D', 'E'], seatNumbers: { across: 'stand', from: 'right', continueFrom: 'N' } }] },
```

Section numbers still run on within each tier, going round the bowl from the south side and skipping stands that don't have that tier and sections that have a block name. Stands with the same tier settings share one cross-section and join seamlessly. Where neighbouring stands differ, or one is missing, each stand's end is closed off with an end wall, and the same goes for roofs.

**Choosing a config.** [`src/config/index.ts`](src/config/index.ts) lists named configs. Start the dev server with `STADIUM_CONFIG=<name>` to build one of them, for example the example ground with four different stands:

```bash
STADIUM_CONFIG=four-stands npm run dev
```

In PowerShell: `$env:STADIUM_CONFIG='four-stands'; npm run dev`. Only the default config is written to `public/data/*.json` (the files in git). Any other config is served from memory by the dev server at the same URLs, and a build writes it into `dist/data/`, so previewing a venue never changes the committed data.

| Name | What it is |
|---|---|
| `default` | The generic three-tier bowl |
| `four-stands` | Example ground with four different stands and a fourth tier |
| `st-james-park` | St James' Park, Newcastle: an approximate model fitted to OpenStreetMap and published capacity. See the notes at the top of [the file](src/config/venues/stJamesPark.ts) for what is measured and what is estimated |

**Rake and sightlines.** Each row rises at least `rowDepth × tan(rakeDeg)`. With `cValue` set (default 90 mm), each riser is made tall enough that the sightline from that row to the nearest point of the pitch passes at least that far above the eyes of the person in front: the standard stadium sightline method, solved row by row. Rakes therefore steepen slightly towards the back: about 24°→31° lower, 31°→32° middle, 34°→35° upper, capped at 35°. By default (`bowl.sightlines: 'shared'`) the governing distance is the closest the front row gets to the pitch anywhere, usually at the corners. All stands use this same distance, so stands with the same tier settings come out with the same cross-section and join seamlessly. With `'stand'`, each side or end is designed for its own touchline or goal line and each corner follows its nearer neighbour. That suits grounds of separate stands (the four-stands example uses it): a stand set further back gets a gentler rake. Where neighbours then differ, the join is closed with an end wall.

Rendering code never reads the config, only the generated JSON, so changing values and restarting the dev server is all it takes.

## Data files

### `stadium.json` (what the renderer consumes)

```ts
{
  version: 2,
  name: string,
  tiers?: [{ id: 1, name: "Lower" }, ...],          // optional tier names, front to back
  pitch: { length, width },                       // metres
  seat: { spacing, inset, aisle, eyeHeight },     // used to build steps under the seats
  shell: {                                        // generic walls/roof; null = none
    shape: { sx, sz, r0, cx?, cz?, squareCorners? }, // front-row line: rectangle with round (or listed square) corners
    stands: [StandShell | null, ...],             // 8 entries: S, SE, E, NE, N, NW, W, SW; null = no stand
                                                  // StandShell.facade?: outer wall finish (default concrete)
    apron?: 15,                                   // paved apron width round the outer walls
    surroundings?: [{ use, height, rings: [[x0, z0, x1, z1, ...], ...] }], // nearby buildings, clear of the walls
    scoreboards?: [{ x, y, z, yaw, width, height }],        // big screens; y = base, yaw turns local +Z to the pitch
    dugouts?: [{ x, y, z, yaw, length, depth, height }],    // team dugouts
    openings?: [{ kind: "players" | "vomitory", side, tier, t, width, rows: [first, end), floorY, doorHeight, canopy? }]
                                                  // gaps through the seats; t = fraction along the stand
  } | null,
  crowd?: { home: ["#111111/#f2f2f2", ...], away?: ["#d4122a"], awaySections?: ["201", ...] },  // team colours
  sections: [{
    id: "214",                                    // number, or the real block name, e.g. "GSQ"
    tier: 2, zone: "sideline" | "end" | "corner", side: "N" | "NE" | ...,
    rowDepth: 0.85,
    rowOffset?: 12,                               // rows of the tier in front, for a band of blocks further back
    ticketSeats?: { from: 532, to: 566, estimated?: true },  // real seat numbers, where the model's differ
    rows: [{ n: 12, label?: "M", seats: [[seatNumber, x, y, z, yaw], ...] }]  // label: row name on tickets
  }]
}
```

Coordinates: origin at the centre spot, **X along the pitch length, Z across it, Y up**, metres.
`y` is the floor (step) level under the seat; the seat-view eye is `y + eyeHeight`.
`yaw` rotates the seat about Y so that its local +Z faces the pitch: the facing direction is `(sin yaw, 0, cos yaw)`.
Rows are listed front to back and seats left to right as seen when facing the pitch.
Version 1 files, which had a single `shell` cross-section for the whole bowl, still load: the loader repeats that cross-section for all eight pieces.

### `tickets.json`

```ts
{
  version: 1,
  currency: "EUR",
  categories: [{ id: "A", label: "Premium", price: 145, color: "#D55E00", pattern: "solid" }, ...],
  sections: {
    "214": {
      category: "C",                              // price zone: colour, label, fallback price
      prices?: [[[60, 12], [65, 30], [60, 12]], ...]  // optional: per row, front first, runs of [price, seats]
    }, ...
  },
  sold: { "214": ["R12-N07", "R12-N08", ...], ... }
}
```

`prices` lists each row's seats left to right (as seen facing the pitch) as runs of `[price, number of seats]`. One run per row gives per-row pricing; any mix of runs gives per-seat pricing. Each row's runs must add up to its seat count. Without `prices`, every seat in the section costs its category's `price`. The mock data prices seats by row (the first rows are cheaper, the middle of a tier dearest, the back of the top tier cheaper) and by position (near halfway costs more than near the corner flags), in steps of €5.

### Seat IDs

`S-{section}-R{row:2}-N{seat:2}`, e.g. `S-214-R12-N07`. IDs are derived from the section label, row number (1 = front row, even when the row is labelled with a letter) and seat number in the data (as set by `seatNumbers`), never from array positions, so they stay stable when the data is regenerated with the same config.

## Plugging in a real stadium

The renderer only reads `public/data/*.json`, so a real venue is a data swap, not a code change.

1. **Export seat positions** from the venue's CAD/BIM or seating plan into the `stadium.json` shape above. You need, per seat: section, row number, seat number, position of the floor under the seat, and the direction it faces. A minimal converter from a CSV with columns `section,tier,zone,side,row,seat,x,y,z,yaw`:

   ```js
   // scripts/csv-to-stadium.mjs  (node scripts/csv-to-stadium.mjs seats.csv > public/data/stadium.json)
   import { readFileSync } from 'node:fs';
   const rows = readFileSync(process.argv[2], 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
   const sections = new Map();
   for (const [section, tier, zone, side, row, seat, x, y, z, yaw] of rows) {
     const s = sections.get(section) ?? { id: section, tier: +tier, zone, side, rowDepth: 0.8, rows: new Map() };
     const r = s.rows.get(+row) ?? { n: +row, seats: [] };
     r.seats.push([+seat, +x, +y, +z, +yaw]);
     s.rows.set(+row, r);
     sections.set(section, s);
   }
   const out = [...sections.values()].map((s) => ({ ...s, rows: [...s.rows.values()].sort((a, b) => a.n - b.n) }));
   console.log(JSON.stringify({
     version: 2, name: 'My Stadium', pitch: { length: 105, width: 68 },
     seat: { spacing: 0.5, inset: 0.5, aisle: 1.2, eyeHeight: 1.2 },
     shell: null, sections: out,
   }));
   ```

   Sort seats within a row left to right (facing the pitch) before writing. Set each section's `rowDepth` to its real step depth.

2. **Write `tickets.json`** from your ticketing system: a category per section and the sold seat keys (`R12-N07`). Every section in `stadium.json` needs a category, or loading fails with a message naming the section.

3. **Stop the generator overwriting your files.** Start with `STADIUM_DATA=external`:

   ```bash
   STADIUM_DATA=external npm run dev
   ```

   In PowerShell: `$env:STADIUM_DATA='external'; npm run dev`.

4. **The building itself.** With `shell: null` the app still draws the pitch, the steps under the seats (built from the seat rows), seats, crowd and labels, but no walls, facade or roof. To show the real building, export it as glTF/GLB and load it with `GLTFLoader` (part of the `three` package, no extra dependency) in `src/main.ts`, then:
   - pass the loaded group to the `Picker` as an occluder, so seats behind walls can't be clicked;
   - add it to the list passed to `buildClearance` in `src/main.ts`, so the free camera and flights stay out of it (clearance is worked out from whatever meshes it is given);
   - set floodlight positions for the evening look (`src/scene/lighting.ts`), which still come from `shell`.

5. **Check the result** in seat view. The scripted checks in the next section are a good starting point.

**Any number of tiers.** Tier ids are positive whole numbers that rise from front to back; they need not be consecutive (1, 2, 3, 7 is fine). Name them with an optional top-level `tiers: [{ id, name }]` in `stadium.json`. Without it the UI uses Main / Lower, Upper / Lower, Middle, Upper for one to three tiers and "Tier N" beyond that.

## Development notes

- Tests (`tests/`, Vitest) cover the generators (every venue: determinism, unique and round-tripping seat IDs, capacities, row labels, block names and seat numbering, scoreboards, dugouts, players' tunnel and vomitories, crowd colours, config errors), handrails, the buildings round the stadium (kept clear of its walls, walls facing out, courtyards open), camera clearance, the ticket data and `Tickets` lookups (price runs, ranges, availability counts checked seat by seat), finding a real ticket's seat (name matching, placing by the block's real numbers, nearest number when those aren't known), the Low preset's seat cards, and the adaptive resolution controller against a simulated display and GPU. Capacity tests pin 54,244 seats for the default stadium and 51,826 for St James' Park, so a deliberate config change means updating them.

- In development, `window.__stadium` exposes the store, camera controller and two helpers in the browser console:
  - `__stadium.goToSeat('S-324-R22-N09')` jumps straight into a seat view without animating, for repeatable screenshots and checks.
  - `await __stadium.benchmark(5)` measures the real on-screen frame rate over 5 seconds at the current view and quality. Keep the tab visible; hidden tabs are throttled.
- Seats use one `InstancedMesh` per section (frustum culling per section, cheap repaints), with a 10-triangle chair up close and a 4-triangle one far away (a 2-triangle card on Low, where "up close" is 35 m instead of 70 m). The crowd uses the same pattern (30 / 4 triangles).
- Shadows come from one directional light and are only redrawn when the lighting or quality changes, because nothing that casts a shadow moves.
- The four floodlight spotlights are removed from the scene by day, not just set to 0: three.js works out every light in the scene for every pixel of every lit material. The evening versions of the materials are compiled once the page is idle (`Lighting.prewarm`), so the first switch to evening doesn't stall.
- Quality presets live in [`src/scene/quality.ts`](src/scene/quality.ts). Touch devices and narrow windows start on Low.
- Adaptive resolution (same file) aims for the display's refresh rate, found from the gaps between animation frames. When the frame rate stays below it (below 58 fps at 60 Hz, about 3% under on faster displays), it lowers the pixel ratio a step at a time:
  - at 60 Hz, down to 0.7× on ordinary windows, or to about 1080p-equivalent sharpness on very large ones
  - above 60 Hz, only down to 85%. If the display rate is still out of reach, it aims for 60 fps at full resolution instead, and tries the display rate again later, waiting longer each time
  - at a steady 30 fps, which may be a browser saving power (an iPhone in Low Power Mode), it tries the lowest resolution for about 2.5 s; if that gains nothing, it goes back to full resolution and aims for 30

  It raises the resolution again once things are steady. The fps readout shows "· NN% res" while resolution is lowered, and "· 60 fps target (display 144 Hz)" while it has settled for 60.
- Measured on an Intel Iris Xe, on High:
  - 60 fps in every view at 1280×800
  - 60 fps at 1920×1080 and 2560×1440, with adaptive resolution
  - about 53 fps in upper-tier seat views at a full-screen 4K window; Low holds 60 there

  Details, plus keyboard and contrast checks, in [docs/VERIFICATION.md](docs/VERIFICATION.md).

## Known limitations

The current list is in [PROJECT.md, section 9](PROJECT.md#9-known-limitations). [docs/VERIFICATION.md](docs/VERIFICATION.md) is the dated report from 2026-11-13, with measured performance and the geometry checks; its own list of what is approximate predates the handrails, vomitories, players' tunnel and dugouts.

## License

[MIT](LICENSE): free to use, copy, modify and distribute, including commercially, as long as the copyright and licence notice are kept.

**Exception: venue data.** Venue configs in [`src/config/venues/`](src/config/venues/) contain information from [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors, available under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/). Those files, and any `stadium.json` generated from them, are covered by the ODbL rather than MIT: credit OpenStreetMap, and share anything you build from that data under the same licence. Venue models are approximate, not official, and are not endorsed by the clubs.
