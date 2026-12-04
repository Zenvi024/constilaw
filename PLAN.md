# Consti 1 Memory Palace: "Loyola Heights, Constitutional Edition"

A walkable and drivable Three.js city, modeled on the Ateneo de Manila (Loyola Heights) campus, for reviewing Consti 1 (Gatmaytan) finals.

## Decisions so far

| Area | Decision |
|---|---|
| Coverage | Cumulative (whole semester). **Excluded per Sir:** Constitutional Commissions, Citizenship, Territory. |
| Source of truth for the syllabus | Zen will upload the finals syllabus. The midterm half already comes from `Consti1_Midterm_Digest_Masterfile.pdf`. |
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

## Proposed campus mapping (DRAFT; Zen to correct)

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
- When is the finals exam? Which districts are weakest, so they get filled in first?
