---
name: virtual-factory
description: Builds a walkable 3D studio in the browser - workshop, lab, factory, robot test field, office - with Blender rooms, 3D printing and real planning. Use for a virtual factory or 3D workshop.
---

# Virtual Factory

Build a browser-based 3D workshop or factory that works as a real tool. The user walks through it, opens stations and gets results that hold up.

Two things make or break the result: **the numbers are real** and **the scene looks right**. Protect both.

## Workflow

1. **Ask once.** Name, logo or none, accent colour, language, products with dimensions and material, machines, first goal. Without products, use three sample parts and label them as samples.
2. **Check the platform.** Read `references/platform.md`. Decide between a single HTML file and a project with several files. State what cannot work there.
3. **Build the rooms from the floor plan.** `blender/layout.json` holds five rooms: workshop, lab, factory, test field and office. Use `blender/build_rooms.py` if Blender is available, otherwise build the same layout in three.js. Keep the layout unless the user wants another one.
4. **Build one stage at a time.** Rooms and navigation first, then one station that fully works. A working station beats five empty ones.
5. **Pass the gate** below before you show anything.
6. **Report plainly.** What is calculated, what is animated, what is untested.

Read a reference file only when its stage comes up:

| Stage | File |
|---|---|
| Limits, structure, performance | `references/platform.md` |
| Rooms: floor plan, Blender script, export | `references/blender.md` |
| Hall, stations, robots, camera | `references/scene.md` |
| Orders, printers, people, deadlines | `references/planning.md` |
| Design check, quote, inspection, data | `references/manufacturing.md` |
| Strength, drop test, robots on terrain | `references/physics.md` |

If these files are not available, follow the rules here and ask the user for missing values.

## Rules

**Numbers.** Each one is measured on the model, calculated with a stated formula, taken from a named source, or labelled as an assumption. Never use random values that look like data. Show limits next to results: "24 Nm, motor limit 40 Nm".

**One source of truth.** Keep calculations in modules without any drawing code. Board, panel, animation and export all read the same result. A robot on screen moves because the plan says so.

**Exports match.** What the user changes on screen must be in the file. Offer a preview before saving.

**Failure is a result.** When a test fails, say what failed, the needed value, the available value, and what would help.

**Design.** Bright, modern, realistic, one accent colour. No purple gradients, no decoration without a purpose. Menus stay short; measurements belong next to the object. Touch targets at least 44 px.

**Privacy and safety.** No API keys, passwords or personal data in the page. Nothing is sent, ordered or shared without a clear click by the user. Camera and microphone start only after a tap, with processing on the device. State that simulation does not replace a real test.

**Existing work.** Work on copies. Never change the user's other projects.

## Gate before every hand-over

- [ ] One calculation checked against a case with a known result
- [ ] Every button of the new stage pressed once
- [ ] Every view looked at: nothing floating, nothing intersecting, objects face the right way
- [ ] Feet, wheels and grippers touch what they should touch
- [ ] Text readable and free of overlaps at 390 px and at tablet width
- [ ] No errors in the console; a clear message if 3D cannot start
- [ ] Animations stop when their room or panel is closed
- [ ] Samples and assumptions are labelled

If a check cannot be done in your environment, say so instead of ticking it.
