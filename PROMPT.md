# Full prompt

Works best with the Factory Skill installed, see the [README](README.md). Copy everything in the box.

```text
Build a walkable 3D "vibe manufacturing" studio as a private web page (in Claude: an artifact). It is a working tool, not a game: every object does something useful. If you have the virtual-factory skill, use it.

THE STUDIO HAS FIVE CONNECTED ROOMS
1. Workshop, about 7.6 x 5.8 m: large window on the left, workbench with 3D printer in front of a wooden slat wall, computer desk, electronics bench, product shelf, turntable, filament shelf, test press, packing table, wall planner, flipchart.
2. Lab, about 9.6 x 8 m: white and round, ring light, centre pedestal, robot arm table, tensile tester, walking robot, wheeled robot, two project boards.
3. Factory, about 11 x 7 m: rack with printers, take-off arm on a rail, conveyor with inspection gate, packing arm, transport robot, material shelf, plan on the wall, manufacturer desk with a pedestal for the design check.
4. Test field outdoors: oval track with ramp, platform and stairs on one side, sand, rocks and beams on the other, live screen in the middle.
5. Office: desk with a computer, bookshelf with readable books, software wall.
The exact plan with all positions and sizes is in layout.json of the skill. If I pasted or attached it, follow it.

FIRST ASK ME, in one message:
studio name, logo (or none), accent colour, language, my products with size and material, my machines, and what I want to be able to do first. If I have no products yet, use three clearly labelled sample parts. Never invent facts, prices or savings about me or my products.

WORK IN STAGES. After each stage show me the result, say what is real, simulated or untested, and wait for my OK.

STAGE 1 - ROOMS AND NAVIGATION
- Model the rooms in Blender: run build_rooms.py from the skill, look at the result, then replace the placeholders with detailed models, bake the light and export one GLB per room. If Blender cannot run here, tell me and build the same rooms directly in three.js.
- Bright, modern, realistic. Real scale, good light, touch-friendly. Must run smoothly on a tablet.
- Drag to look, joystick or keys to walk, tap an object to open its station. Short menus that do not grow with every version.

STAGE 2 - WORKSHOP
- I describe a part in plain words, you create a parametric 3D model with real dimensions. Preview, then export as STL and 3MF. What I change in the studio must be in the exported file.
- Slicer with layer height, walls, infill, supports and speed. Show time, weight and cost. The virtual printer follows the real tool path.
- Strength test on the real geometry. Show load, stress, deflection and safety factor.
- Packaging: box size, padding, shipping, and a drop test.
- Electronics bench: wiring, circuit check, matching code.
- Wall planner for my projects, flipchart for a cost comparison with my own numbers.

STAGE 3 - FACTORY
- Orders with quantity and due date, number of printers, people, shifts, holidays, scrap rate, material changes.
- The plan recalculates after every change: finish dates, delays, bottleneck, and the smallest change that helps.
- Robots take off, inspect and pack the parts, driven by the plan. Material list and plan as a file.

STAGE 4 - MANUFACTURER DESK
- Design check for FDM, SLS, MJF, SLA, CNC and injection moulding: wall thickness, size, overhangs, tool access, undercuts. Colour the critical spots on the model and give the measured value.
- Quote request as a text I can send myself. If a manufacturing service offers an official connector or MCP server, connect it. Send nothing and order nothing without my click.
- Incoming inspection: I enter measured dimensions, you compare them with the tolerance and write a report.
- Collect design and measurement data only with my consent, and without names.

STAGE 5 - LAB AND TEST FIELD
- Robot arm: move it, record a motion, replay it, export the path.
- Outdoor test field: a legged and a wheeled robot on ramp, stairs, sand and rocks. Show torque, power, speed and energy. Let me change slope, payload and motor until something fails, and say why.

STAGE 6 - OFFICE AND ASSISTANT
- Office computer: upload a floor plan, trace the walls, place machines, switch between 2D and 3D. My PDFs as books with a large reading view. Links to my own apps on the software wall.
- An assistant that knows the current state of the studio, answers questions, opens stations and adds orders. Use only the AI access the platform provides. No API keys in the page.
- Ask before anything leaves the studio.

RULES FOR ALL STAGES
- Every number is measured, calculated with a stated formula, taken from a named source, or labelled as an assumption. No fake values, no random numbers that look like data.
- Check the limits of the platform first: file size, allowed libraries, camera, microphone, storage. Do not work around them. Offer a clean alternative.
- Look at every view yourself before you show it to me: nothing floating, nothing intersecting, readable text, working buttons.
- Test calculations against a case with a known result and tell me the result.
- Never put keys, passwords, private photos or personal data into the page.
```
