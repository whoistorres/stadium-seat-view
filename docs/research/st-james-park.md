# St James' Park: research notes

Facts gathered to check and correct the approximate St James' Park model
([src/config/venues/stJamesPark.ts](../../src/config/venues/stJamesPark.ts)). Checked 2026-11-26.
Model compass letters: N = Milburn, E = Leazes, S = East Stand, W = Gallowgate.

## Sources

| Source | Date | What it gives |
|---|---|---|
| Club, [Our Stadium](https://www.newcastleunited.com/en/matchday-information-hub/our-stadium) → "Seating Categories" PDF | file updated 11 Aug 2026 | **Official block map**: every block label, its level and position, and the visiting supporters' area |
| Club, same page → "Stadium Map" PDF | file updated 11 Aug 2026 | Turnstiles and entrances; away turnstiles 89–94 and away ticket office behind the Leazes Stand. No block names |
| Club, [Level 7 Singing Section](https://www.newcastleunited.com/en/news/seat-swaps-last-chance-to-secure-your-season-ticket-in-the-level-7-singing-section) | 6 Jul 2026 | Singing section: "Leazes West Corner Blocks L7C, L7D and L7E", next to the away fans, over 1,700 spaces |
| Club, [Fan Advisory Board June summary](https://www.newcastleunited.com/en/news/fan-advisory-board-minutes-from-june-meeting) → minutes PDF (meeting 8 Jun 2026) | 3 Jul 2026 | New screens planned; a **Gallowgate screen** confirmed, to "face outward"; no seats lost, no views affected |
| Club, [St. James' Park improvements](https://www.newcastleunited.com/en/news/st-james-park-improvements) | 21 Aug 2026 | Four new in-bowl replay screens installed (no positions or sizes); capacity now **52,719**; new safe standing on Level 7 |
| Club, [26/27 season ticket information](https://www.newcastleunited.com/en/news/26-27-season-ticket-information) | 6 Mar 2026 | New higher-visibility bowl screens planned (no positions) |
| BritBrief, [new scoreboards](https://britbrief.co.uk/business/tech/newcastle-united-to-install-new-scoreboards-at-st-james-park.html) (citing ChronicleLive and the FAB minutes) | Jul 2026 | Two new scoreboards, Strawberry Corner and Gallowgate End; Leazes End screen replaced |
| NewcastleWorld article cited by Gemini (Milburn screen) | — | Could not be opened (HTTP 403). Unconfirmed |
| A View From My Seat, [St James' Park sections](https://aviewfrommyseat.com/venue/St+James%27+Park/sections/) | fetched 26 Nov 2026 | 362 fan photos tagged with block, row and seat across 128 blocks: row letters, seat numbers and the corner prefixes. User-entered, so single tags can be wrong. Level 7 blocks re-read 20 Dec 2026 (119 tags) |

The club PDFs and images are not copied into the repo; only the facts below are.

## Block map (club "Seating Categories", 2026-27)

Labels are as printed on the club's map: short codes that repeat between stands (there is an
`L7A` in both the Milburn and the Leazes Stand). Third-party ticket sites prefix them with the
stand (`MSL1A`, `ESA`, `GSQ`), which matches the fan photo labelled "GS-Q".

Orders below are **left to right as seen sitting in that stand facing the pitch**.

### Milburn Stand (model N), left = Leazes end, right = Gallowgate end
- **Level 7 (L7, back):** L7H, L7G, L7F (Category 2), L7E, L7D, L7C, L7B, L7A (Family Area). 8 blocks.
- **LL7 (front rows of Level 7):** LL7H, LL7G, LL7F, LL7E … LL7A, one under each L7 block.
- **L4:** L4H, L4G, L4F, L4E | L4D, L4C, L4B, L4A (corporate hospitality).
- **L2 (Platinum Club):** L2H, L2G, L2F, L2E | L2D, L2C, L2B, L2A.
- **LL2 (Bar 1892, front of L2):** LL2H … LL2E | LL2D … LL2A.
- **L3 (Directors Box):** L3D, L3C, L3B, at halfway between the two halves above.
- **L1 (lower, pitchside):** L1I, L1H, L1G, L1F, [players' tunnel], L1D, L1C, L1B, L1A. 8 blocks; there is no L1E (the tunnel takes its place).

### Milburn–Leazes corner (model NE): Leazes Stand numbering
- **Level 7:** L7A, L7B (where Milburn meets the curve), L7C, L7D, L7E (round the corner). L7C–L7E: the 2026-27 singing section, with safe standing.
- **LL7:** LL7A, LL7B, LL7C, LL7D, LL7E.
- **L4 (Category 3):** L4A–L4F round the corner.
- **L2:** L2A, L2B, L2C, L2D round the corner.

### Leazes Stand (model E), left = East Stand end, right = Milburn end (as seen from the stand)
- **Level 7 (Visiting Supporters, safe standing):** L7M, L7L, L7K, L7J, L7H, L7F (no L7G or L7I). 6 blocks, the whole straight upper tier.
- **LL7 (front of Level 7, also visiting):** LL7M, LL7L, LL7K, LL7J, LL7H, LL7F.
- **L6 (Park Grill):** L6E … L6A, at the front of Level 7.
- **L4:** L4X, L4W, L4V, L4U, L4T.
- **L2:** L2S, L2R, L2Q, L2SB (Wings), L2P, L2N, L2M.
- **L1 (lower):** L1L, L1K, L1J, L1I, L1H, L1G (back), and L1F … L1A (front, Category 3).

### Leazes–East corner (model SE)
- Back: E, D, C, B, A; front: J, H, G, F (letters as printed; exact order around the curve to be confirmed on a larger print).

### East Stand (model S), left = Gallowgate end, right = Leazes end
- **Front (Category 1):** F, E, D, C, B, A.
- **Back (Category 1):** M, L, K, J, I, H. (No G printed.)

### Strawberry Corner, East–Gallowgate (model SW)
- A, B, C, D, E, F; several marked safe standing (the South East Corner standing area).

### Gallowgate Stand (model W), left = Milburn end, right = East Stand end
Four bands, front to back:
- **Front:** E, D, C, B, A.
- **Second:** J, I, H, G, F.
- **Third:** Q, P, N, M, L, K (no O).
- **Back:** V, U, T, S, R.

### Gallowgate–Milburn corner (model NW)
- A, B, C, D, E; The Rooftops with Fenwick (hospitality) at the back.

## Rows and seat numbers (fan photo tags, 2026-11-26)

From the block, row and seat tags on A View From My Seat. "Rows" is the furthest-back row seen in
each block, so the real count can be a little higher. Photos were not copied; only the tags.

- **No I or O rows.** In 362 tags, I appears once (one Platinum Club photo) and O never, while H
  and J appear 10–15 times each. So rows run A–H, J–N, P–Z: row Y is the 23rd row.
- **Doubled letters at the front.** The lowest parts use AA, BB, CC...: Milburn L1 (AA–NN, 13
  rows), Leazes L1 (AA–FF in the front blocks, GG–MM in the blocks behind: one run of 12 rows),
  the Gallowgate lower blocks A–J (AA–JJ seen), the Leazes–East corner front blocks F–J (AA–MM),
  and Gallowgate–Milburn corner block A (KK). Everything else uses single letters from A.
- **Corner prefixes:** LWC (Leazes West Corner, the Milburn–Leazes corner, which matches the
  club's "Leazes West Corner Blocks L7C, L7D and L7E"), LEC (Leazes East Corner), GEC (Gallowgate
  East Corner, Strawberry Corner) and GWC (Gallowgate West Corner, the Gallowgate–Milburn corner).
- **Level 7:** L7 rows to Y in the Milburn and Leazes Stands (23 rows); LL7 rows A–E (5 rows);
  Leazes L6 rows to C (3 rows). So Level 7 is about 28 rows deep in the Milburn Stand and 31 in the
  Leazes End. A fan in LS-L7H mentions 186 steps up to row W.
- **Leazes lower levels:** L1 12 rows (AA–MM), L2 rows to X (22), L4 rows to S (17): about 51
  rows below Level 7.
- **Milburn lower levels:** L1 13 rows (AA–NN); LL2 rows to M (one W); L2 and L4 tags mix single
  and doubled letters (A–P and CC–UU), so their scheme is unclear.
- **East Stand:** blocks A–F rows to R (16), blocks H–M rows to W (21). The tags call H–M the
  East Stand Upper. Both start at A.
- **Gallowgate:** upper blocks R–V rows to U (19; a fan calls GS-V row U the back row), K–Q seen
  to H; lower blocks seen to JJ. Strawberry Corner (GEC) rows to U; Gallowgate–Milburn corner
  (GWC) B–E rows to Y.
- **Seat numbers run along the whole stand, right to left** as seen from the seat. Milburn L1
  runs from about 1 in L1A to about 222 in L1I; Leazes L2 from L2M to L2S; Leazes L4 from 1 in
  L4T. East Stand A–F and H–M are numbered separately, each from about 1 at the Leazes end.
  **Level 7 is one run round the corner:** about 1 in Milburn L7A, about 200 in Milburn L7G,
  about 250–400 through the Leazes West Corner, and about 400–566 across the Leazes L7 blocks.

## Applied to the model (2026-11-26)

- Every block above is a section, named with the stand prefix fans and ticket sites use (MS,
  LS, ES, GS, LWC, LEC, GEC, GWC), in bands where the map stacks them. Leazes–East corner H and J
  are placed side by side.
- Away crowd: all 12 straight Leazes Level 7 blocks (LL7F–LL7M, L7F–L7M).
- Screens: Gallowgate End, Strawberry Corner, Leazes End. The Milburn screen was removed.
- Capacity: model 53,804 (was 52,162), against the club's 52,719. The real blocks are wider than the old
  generated sections, so there are fewer aisles.

## Applied to the model: rows and seat numbers (2026-11-26)

- Rows per band from the furthest-back row tagged in fan photos; lettering skips I and O and
  doubles at the front of the lowest levels; seats numbered right to left along each band, Level
  7 in one run from Milburn L7A round to Leazes L7M.
- Milburn/Leazes tiers re-shaped to those rows: lower tier 51 rows (16° rake, 20 mm sightline
  target), Level 7 28 rows (31 in the Leazes End with L6 in front), hanging about 16 m out over
  the lower tier with a sloped underside. Real Leazes L7 row F sits where the photo fit put the
  camera (92.6 m out, eye 28 m up).
- Leazes West Corner: lower tier starts 12 rows back (it has no L1 blocks), an inference.
- Capacity: model 53,317, against the club's 52,719.
- Not yet matched: Milburn L2/L4 lettering, Level 7 seats per row about 15% short.

## Applied to the model: East Stand and Gallowgate West Corner (2026-11-29)

- East Stand: 37 rows (A–F to R, H–M to W). To fit OSM's 29 m depth its rows are 0.76 m deep
  (an estimate, as in an older stand); its corners use the same rows so they line up.
- Leazes East Corner back blocks to row S (17).
- Gallowgate West Corner back blocks B–E stop at row Y (23). The club's map puts The Rooftops
  (hospitality) at the back of that corner, so the space behind row Y is enclosed and the roof
  stays level with the Gallowgate End's.
- Capacity: model 52,681, against the club's 52,719. (52,645 once the players' tunnel took 36 seats at the Milburn halfway, on 2026-12-02.)

## What this meant for the model (before the blocks were applied)

- **Away fans:** the official map marks the **whole straight Leazes Level 7** (L7F–L7M with LL7F–LL7M) as Visiting Supporters, running from the singing section by the Milburn corner to the East Stand end. The model's six Leazes upper sections (201–206) match those six blocks; it currently marks only the three at the East Stand end. The usual league allocation (up to about 3,000) is smaller than the area, so part may be left empty or used as segregation.
- **Screens:** Gallowgate confirmed by the club (minutes); Strawberry Corner and the Leazes replacement from press reports of the same meeting. **No source for a Milburn screen.** Sizes, heights and whether "outward" means facing the pitch are unknown. The club also mentions four in-bowl replay screens, positions unknown.
- **Capacity:** 52,719 (club, Aug 2026). Model: 52,162.
- **Tiers:** Milburn and Leazes have more levels than the model's two tiers (L1; LL2/L2 and L3 hospitality; L4; L6 Park Grill; LL7/L7). Gallowgate has four bands of blocks; the model has a front part and a back part.
- **Block counts vs model sections:** Milburn L1 8 (model 9), Milburn L7 8 (model 9), Leazes L7 6 (model 6), East 6 front + 6 back (model 8, one tier), Gallowgate 5 + 5 + 6 + 5 (model 6 per tier).

## Still unknown
- **Upper-tier overhang:** no plan, section drawing or dimension found. Next place to look: Newcastle City Council's planning portal (applications for the 1990s–2000 Milburn/Leazes expansion).
  Tried 2026-11-26: the old portal host (publicaccess.newcastle.gov.uk) no longer exists, and
  the council's servers (newcastle.gov.uk, new.newcastle.gov.uk) didn't answer from outside the
  UK, though gov.uk did. Third-party planning mirrors only list recent applications. Background
  found: the Milburn/Leazes tier and roof were built June 1998 – August 2000 (contractor Ballast
  Wiltshier, engineer WSP), and the cantilever roof is about 64.5 m long; that is its length, not
  the tier overhang. Other places for drawings: Tyne and Wear Archives, WSP project notes.
- Screen sizes and exact positions.
- Row counts for the blocks no tagged photo reaches the back of (the counts used are minimums).

## Buildings round the ground (2026-12-03)

- Source: OpenStreetMap through the Overpass API (data of 2026-12-03), every building within 300 m
  of the stadium outline; [scripts/osm-surroundings.mjs](../../scripts/osm-surroundings.mjs) keeps
  those within 360 m of the centre spot and writes
  [stJamesParkSurroundings.ts](../../src/config/venues/stJamesParkSurroundings.ts).
- Placing: the stadium relation's inner ring (118.7 x 75.7 m, the pitch plus 6.85 m and 3.85 m gaps)
  gives the centre spot and the pitch axis, bearing 330.2 degrees to the Leazes End.
- Heights: tagged on only 32 of 195 footprints (The View 50 m, Business School 45 m, Wellbar
  Central 40.5 m, One Strawberry Lane 35 m, and storey counts); the rest are guessed by type.
- Leazes Terrace lands about 5 m behind the East Stand's outer wall, as on the map. One building at
  the Milburn-Leazes corner stood inside the model's square corner and was left out; since the
  corners were rounded (2026-12-09) all of them fit.

## Corners (2026-12-09)

- The stadium relation's outer ring, in model metres from the centre of the inner edge: in every
  corner the outer wall is a quarter circle about the corner of the inner edge (59.3, 37.8 from the
  centre). Radius about 29.5 m Leazes-East, 31 m East-Gallowgate (Strawberry Corner), 43 m
  Gallowgate-Milburn, and about 64 m Milburn-Leazes, where stair towers stick out of the curve.
  Each radius is roughly that corner's depth, so the rows curve round a point near the corner of
  the inner edge: the generator's round corners with a front-row radius close to 0 (0.5 m used;
  6 m at first, which cut 12 m off every straight).
- Capacity: model 51,826 (52,645 with square corners, 49,118 with round ones and a 6 m radius),
  against the club's 52,719.

## Seats per row (2026-12-09)

- Fitted against the tags' seat numbers (each tagged block's lowest and highest seat, against the
  model's range for that block). With 0.5 m seats and 1.2 m aisles, a front-row radius near 0 put
  26 of 78 tagged blocks fully inside the model's range (17 with 6 m). Milburn L1, L7 and LL7,
  Leazes L1-L6 and the Gallowgate End mostly land within 10 seats.
- Narrower seats were tried: 0.46-0.48 m match the numbers a little better but give 53,000-57,000
  seats, well over the club's 52,719. So the real seat numbering probably has gaps (between blocks
  or at stairs), and 0.5 m is kept.
- Still short: Level 7 round the Milburn-Leazes corner, about 90 seats a row in the model against
  about 145 in the tags (L7A 254 to L7E 398), which carries on into the Leazes L7 numbers (L7M row F
  422-444 against 532-566). Over: East Stand front blocks (ES-F 181-216 against 145-181).

## Level 7 round the Milburn-Leazes corner (2026-12-20)

Tags re-read from A View From My Seat for every Level 7 block with photos (119 tags across 31
blocks; two are plainly wrong: LWC-L7B "row WC seat 35" and LS-L7H row X seat 73). Lowest to
highest seat seen in each block:

| Block | Tags | Model (2026-12-09 geometry) |
|---|---|---|
| MS-L7A | 1-27 | 1-27 |
| MS-L7B, L7C | 37-46, 63-77 | 28-54, 55-81 |
| MS-L7E, L7F, L7G | 129, 164, 174-199 | 109-135, 136-162, 163-189 |
| MS-LL7F, LL7G, LL7H | 148-157, 185-186, 219 (row D) | 136-162, 163-189, 190-216 |
| LWC-L7A | 254 (row N) | 217-243 |
| LWC-L7B | 275-304 | 233-270 |
| LWC-L7C | 329 (row R) | 249-297 |
| LWC-L7D | 353 (row H) | 265-324 |
| LWC-L7E | 339-398 | 281-351 |
| LWC-LL7C, LL7E | 293 (row A), 339 (row C) | 243-261, 269-291 |
| LS-L7F | 407-424 | 297-374 |
| LS-L7H | 430-454 (one row A tag 380) | 320-397 |
| LS-L7J, L7K | 454-477, 450-507 (one 546) | 343-420, 366-443 |
| LS-L7L, L7M | 513-533, 532-566 | 389-466, 412-489 |
| LS-LL7H to LL7L | 368-393, 406-424, 436-454, 455-477 | 305-337, 328-360, 351-383, 374-406 |
| LS-L6C, L6D | 76, 98 (row C) | numbered on their own from 1 |

What the tags say, seats a row:

- **Milburn Stand:** about 27 a block, about 226 in all. The model's 216 is within about 10.
- **Leazes West Corner:** LL7 from about 220 to about 340 (**about 120**) and L7 from about 227
  to about 400 (**about 173**, 27-35 a block). The model has 65-75 in LL7 and 80 (row A) to 135
  (row Y) in L7, about 21 a block in the middle rows.
- **Leazes End:** about 27 a block, **about 162** across six blocks. Its straight is 78 m (pitch
  width and two 5 m run-offs); at 0.5 m seats with 1.2 m aisles it holds at most about 144, which
  is what the model has.

The Leazes figure cannot be physical at 0.5 m: the real seats there are narrower (about 0.45 m)
or the numbering skips. So seat numbers are not a direct count of seats, in the corner either.
Even so, the corner holds about 1.6 times the model's seats in each row.

Tried in memory, not applied (capacity against the club's 52,719):

| Corner Level 7 | LL7 a row | L7 a row (row N) | Leazes L7M ends | Capacity |
|---|---|---|---|---|
| As built (16.2 m overhang) | 65-75 | about 110 | 489 | 51,826 |
| 8 m further back | about 90 | about 135 | 514 | 52,526 |
| 16.2 m further back (no overhang) | about 125 | about 160 | 539 | 53,226 |
| Square corner instead of round | about 100 | about 140 | 529 | 53,581 |

In the two set-back runs the corner's concourse was made shallower by the same amount, so its
outer wall stays where it is. With no overhang the corner matches the tags well, but every piece
of the bowl has one cross-section all along it: the corner's Level 7 would start 16 m behind the
Milburn and Leazes Level 7 where they meet, and each row would sit about 10 m below the rows of
the stands either side at the same distance out. Level 7 would no longer be one run round the
corner. Joining them smoothly needs a corner whose cross-section changes along its length (the
overhang easing off towards the middle), which touches the rows, meshes, aisles, overhang
underside, roof, openings and camera clearance. Pushing all of Level 7 back instead would move
Leazes row F 16 m from where the fan photo puts it.

Left as it is until there is better evidence: a photo from the corner's LL7 or front L7 rows,
or a plan of the corner, would show whether the real tier there is set further back. Separately,
real ticket numbers could be mapped to a model seat in each block, so a fan's real
seat number finds a seat even where the counts differ.

## Real seat ranges for the ticket lookup (2026-12-27)

`ticketSeats` in `stJamesPark.ts` holds the real seat numbers of the blocks the model numbers
differently, so a real ticket is placed in proportion along its row. The model is unchanged.

- **From tags near both ends of the block (10):** MS-L7G 171-199, LWC-L7E 365-402, LS-L7F 403-428,
  L7H 429-454, L7J 454-480, L7K 481-509, L7L 510-533, L7M 532-566, LS-LL7H 368-393 and
  LS-LL7L 455-480. The ends reach up to 4 seats past the outermost tags, to meet the next block.
- **From the tags already recorded for ES-F:** 145-181.
- **Estimates (23):** the other Level 7 blocks from Milburn F to Leazes LL7M share out the numbers
  between those; LWC-L7B's tags (275-304) only pin its high end. ES-A to ES-E share out 1-144.
- **Assumed:** one range for every row of a block. The tags show that on the straights; round the
  corner, longer back rows may hold more numbers.
- **Not used:** tags whose number belongs to another block (LWC-L7E L339, LS-L7H A380, LS-L7K
  B454, C450 and V546) and the two junk ones above.
