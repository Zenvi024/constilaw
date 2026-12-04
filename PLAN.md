# Consti 1 Memory Palace: "Loyola Heights, Constitutional Edition"

A walkable and drivable Three.js city, modeled on the Ateneo de Manila (Loyola Heights) campus, for reviewing Consti 1 (Gatmaytan) finals.

## Decisions so far

| Area | Decision |
|---|---|
| Coverage | Cumulative (whole semester). **Excluded per Sir:** Constitutional Commissions, Citizenship, Territory. |
| Source of truth for the syllabus | `Consti1_Syllabus_DanGat.pdf`, transcribed to `palace/data/outline.txt` (the city's structure). |
| Map | Hybrid: Ateneo campus layout, with Constitution-themed districts and buildings. |
| Movement | Outside: walk or drive (toggle). Inside buildings: walk only. |
| Look | Realistic-ish: textures, real-time shadows and day lighting, kept light enough for a MacBook browser. |
| Mnemonics | Absurd and funny scenes. Filipino pop culture and campus in-jokes are welcome. |
| Features | Guided tour route, search and teleport, and progress tracking (saved in the browser). |
| Delivery | A separate private Claude artifact link. The source is also committed here. |
| Staging | Ship the drivable campus skeleton first, then fill in one district at a time. |

## Hierarchy (the "address" of every fact)

```
District  = broad Part of the syllabus      (e.g., Judicial Review)
 └ Building = topic                          (e.g., Requisites of Judicial Review)
    └ Floor  = subtopic                      (e.g., Standing)
       └ Room = doctrine / sub-subtopic      (e.g., Citizen Standing)
          ├ Provision plaque at the door      (constitutional text)
          ├ Case cards on the walls           (1-line facts, issue, ruling, **doctrine**)
          └ One absurd 3D mnemonic per case   (+ a one-line "why this image" hook)
```

The address works as a recall chain: "Gesù → 2nd floor → Room 3 → the karaoke machine = *Fortun v. GMA*."

## Stage 1 status: SHIPPED (the skeleton)
- 7 districts, 31 buildings, 120 rooms and 304 case placements (290 unique cases), all taken from the syllabus.
- Excluded: IV-A Territory, IV-B-1 Citizenship, and the final "Constitutional Commissions" block.
- **Correction:** *Funa v. COA*, *Funa v. CSC*, *Gaminde* and *Ifurung* are listed under Executive › Power of Appointment, so they **stay** (in SEC-B).
- Where the same case appears in two places, it gets two loci linked by "Also appears at" (for example, *IBP v. Zamora* under associational standing and under the calling-out power).
- Edit the mapping in `palace/js/campus.js` and the structure in `palace/data/outline.txt`, then run `python3 tools/build_palace.py`.

## Stage 2 status: district fills
| District | Status |
|---|---|
| V-B Executive | **Filled.** 63 case cards (21 from the Nov 3 digests; 36 Claude summaries to verify; 5 low-confidence; 1 pending: *Pamatong v. Duterte*), a mnemonic scene on every pedestal, and provision plaques in all 25 rooms. |
| I Basic Concepts (Gate 2) | **Filled.** 3 U.S. cases (Obergefell, 303 Creative, Dobbs) from the midterm masterfile, with scenes and a theme plaque. |
| II Interpreting (Old Rizal) | **Filled.** 14 cases from the midterm masterfile, scenes on every pedestal, plaques for supremacy, interpretation aids and Art. XVII. |
| III Judicial Review (De la Costa, Areté, Matteo Ricci, Rizal Library) | **Filled.** 28 cases from the midterm masterfile (plus Sanlakas and IBP v. Zamora from the Executive fill), plaques in all 16 rooms (requisites, ripeness, mootness exceptions, each kind of standing, lis mota). |
| IV People & Government (Faber, Xavier, Kostka) | **Filled.** 21 cases from the midterm masterfile (Zabal was already filled), plaques in all 9 rooms. |
| V-A Congress | **Filled.** 106 cases in `congress_a`–`congress_d.json` with 40 plaques. 75 come from the midterm masterfile, 22 use the DG reviewer's doctrine lines (`reviewer`) and 6 are Claude summaries (4 low-confidence). Three 2025–2026 cases are `pending` (Ong v. Senate Tricomm, Generillo, Torreon). |
| V-C Judiciary | **Filled.** 55 new cases in `judiciary_a`/`judiciary_b.json` with 26 plaques. Republic v. Sereno, Agcaoili and Bengzon v. Drilon are shared with Congress. Your Nov 3 digests and the midterm masterfile cover none of them, so cards use the DG reviewer's doctrine lines (`reviewer`) or are Claude summaries. Re: Nilo Divina (2024) is `pending`. **All 290 cases now have cards.** Finals: **December 16, 2026**. |

Content lives in `palace/data/content/<district>.json`: `rooms.{roomId}.provision` and `cases.{caseKey}` with `doctrine`, `facts`, `issue`, `ruling`, `src` (`digest` = Nov 3 digests, `midterm` = midterm digest masterfile, `reviewer` = doctrine from the DG reviewer with Claude-written facts, `claude`, `claude-low`, `pending`) and `mnemonic {hook, props[]}`. Props come from `palace/js/mnemonics.js` (`PROP_TYPES`). Run `python3 tools/build_palace.py` after editing.

## Recurring cast (mnemonic scenes)
| Character | Look | Stands for |
|---|---|---|
| The President | White barong, red sash, shades (yellow for Cory) | Any act of the sitting President |
| Tita COA | Green visor, calculator | COA disallowances and audit |
| Juan | Salakot | The citizen or taxpayer petitioner |
| The Judge | Black robe | The Supreme Court or a named justice/ponente |
| Soldier / Cop | Olive with helmet / navy with cap | AFP / PNP |
| The CA gate | A gate labeled CA | Commission on Appointments confirmation |

## Controls (batch 4 changes)
- Campus pulled ~28% tighter (`SCALE` in `campus.js`); building sizes unchanged; `node tools/check_layout.mjs` passes.
- Look up/down: ↑/↓ (walking), mouse, or drag. Walk forward and back with W/S.
- Zoom: scroll/pinch, +/− keys, or the buttons under the minimap. In: narrower FOV. Out: wider FOV, then third person, then bird's-eye (outdoors).
- Driving: speed-aware steering, lane assist when you let go of steering, sliding along walls, adjustable chase camera.

## Campus mapping as built (see palace/js/campus.js)
| Landmark | Topic |
|---|---|
| Gate 2 Pavilion | I. Basic Concepts |
| Old Rizal Library | II. Interpreting the Constitution |
| Dela Costa / Areté / Matteo Ricci | III-A Separation of Powers / III-B Theory / III-C Political Questions |
| Rizal Library | III-D Requisites of Judicial Review (5 floors; Proper Party is 8 standing rooms) |
| Faber / Xavier / Kostka | Suffrage / Government / State Immunity and Inherent Powers |
| Blue Eagle Gym, Covered Courts, MVP Center, Gonzaga, Bellarmine, Berchmans, Henry Sy, Moro Lorenzo, Grandstand | Congress 1-9 (composition, election, organization, privileges, electoral tribunals, Commission on Appointments, powers, legislative process, other powers and impeachment) |
| Leong, SEC-A, SEC-B, Gesù, Manila Observatory, JGSOM, PLDT-CTC, SEC-C | President, executive power and control, appointment, clemency (the confessionals), Commander-in-Chief and emergency powers, loans and foreign affairs, immunity, Vice President |
| Faura, SDC, Jesuit Residence, Cervini, Eliazo | Judicial power and the SC, SC autonomy and decisions, SC administrative powers, lower courts, JBC and automatic release |

## Original draft mapping (superseded)

| District (syllabus Part) | Ateneo landmark | Why it sticks |
|---|---|---|
| I. Preliminary Readings and Basic Concepts | **Gate 2 plaza and the Eagle** | It's the first thing you pass, the "entry" into constitutional law. |
| II. Interpreting and Amending the Constitution | **Rizal Library** | The library holds the text, the framers' records and precedent: textualism, originalism and stare decisis. |
| III. Judicial Review | **Church of the Gesù** (on the hill) | It's the highest point, and it has the "final say." Standing becomes the pews: who gets to be heard. |
| IV. People (Suffrage) and Government | **Xavier Hall and Faber Hall** | Xavier is the administrative "State": immunity from suit, de facto and de jure governments, inherent powers. Faber is suffrage. |
| V-A. Congress | **Blue Eagle Gym and Moro Lorenzo** | It's the big assembly hall, with quorum, crowds, rules of the game and players getting disciplined. |
| V-B. The Executive | **SEC A/B/C and Leong Hall** | It's a big complex with wings: control and supervision, appointment and removal, and diplomacy, budget and veto. |
| ↳ Commander-in-Chief and Emergency Powers | **Covered courts and the field by Moro Lorenzo** | It's open ground for troops: calling-out power, martial law and suspension of the writ of habeas corpus. |
| ↳ Pardon and Executive Clemency | **Gesù confessionals** (an annex of the Executive) | Confession leads to forgiveness. A deliberate cross-link: the President "pardons" inside the church. |
| V-C. The Judiciary (Art. VIII) | **Matteo Ricci and Areté** | TBD pending the syllabus. |
| Accountability (Ombudsman, Impeachment) | **Gonzaga Hall** | TBD pending the syllabus. (Ifurung v. Carpio-Morales is about the Ombudsman, Art. XI, so it **stays**.) |

### Nov 3 coverage zip: exclusion check
- **Excluded (Constitutional Commissions):** *Funa v. Villar* (COA), *Gaminde v. COA* and *Funa v. CSC*. To be confirmed against the syllabus.
- **Kept:** *Funa v. Agra* (Art. VII, §13, the bar on holding multiple offices) and *Ifurung v. Carpio-Morales* (Ombudsman).
- **Midterm material excluded:** Part IV-A Territory and Part IV-B-1 Citizenship.

## Build stages
1. **Skeleton:** the campus ground, roads, landmark shells, walk and drive controls, minimap, search and teleport, the tour path and the progress-tracking framework. No content yet.
2. **District fill-ins**, one at a time, in the order Zen chooses: buildings, floors, rooms, case cards and mnemonic objects.
3. **Polish:** lighting, performance pass and phone controls.

## Open questions (batch 4)
- Upload the finals syllabus to the repo.
- Correct the campus mapping above.
- ~~Exam date~~ December 16. ~~Order~~ syllabus order. ~~Recurring characters~~ yes. ~~Closer buildings, easier driving, look/zoom~~ done.
