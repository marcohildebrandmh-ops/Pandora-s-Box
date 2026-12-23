# Lite prompt

One room in a single HTML file. Copy everything in the box and paste it into your AI chat. For the exact hall, attach [`layout.json`](skill/virtual-factory/blender/layout.json) as well.

```text
Build a walkable 3D mini factory as ONE self-contained HTML file. It must run smoothly in the browser on a tablet and on a laptop.

TECH
- three.js 0.160 or newer from cdn.jsdelivr.net as an ES module, with an import map. No other libraries, no external images, no build step, no API keys.
- Real scale: 1 unit = 1 metre. Soft shadows, room-environment reflections, physically based materials.
- Cap the pixel ratio at 2. Stop rendering while the page is hidden.
- Load three.js with a dynamic import, so that you can show a clear message instead of an empty page if WebGL or the library fails.

LOOK
- A bright, modern production hall: light floor with marked lanes, large windows, steel columns, one accent colour. Realistic proportions, nothing floating, nothing intersecting. No purple gradients, no generic AI look.

MOVE
- Drag to look around. On-screen joystick for touch, WASD and arrow keys for keyboard. Walls and machines block the way.
- Tap a station: the camera glides there and a panel opens. The whole station stays visible beside the panel, or above it on a phone. A close button leads back.

- The start view shows all three stations at once, on a wide screen and on a phone held upright.

LAYOUT
- If I attached layout.json, use the positions, sizes and camera points of its "factory" room (metres, Z up; convert to three.js as x, z, -y). Otherwise design a hall of about 11 x 7 x 4.2 metres.

STATIONS
1. Printer wall: up to 8 3D printers. The parts grow layer by layer and match the running plan.
2. Robot line: one arm on a rail takes finished parts off, a conveyor moves them past an inspection gate, a second arm packs them into a box. The arms use inverse kinematics, so the gripper really reaches the part. Robots move in real seconds and may show only some of the parts; say so in the panel.
3. Planning board on the wall: a Gantt chart with one row per printer, drawn from the real plan.

PLANNING THAT REALLY CALCULATES
- The plan starts now. A visible clock runs through it, with pause, several speeds and restart. Printers and counters follow this clock.
- Orders: product, quantity, print hours per part, due date. The user can add, edit and delete orders.
- Settings: number of printers, people, working hours per day, scrap rate, minutes of manual work per part.
- Printers run day and night. People only work during working hours, Monday to Friday.
- Parts to start = quantity / (1 - scrap rate), rounded up. Sort by due date and give each part to the printer that is free first. Manual work queues up behind it. Every started part needs the manual work, including scrap, which goes into a reject bin.
- Show per order: finish date, days late. Show overall: printer load and people load as hours needed / hours available until the last due date, and which one is the bottleneck. Explain values above 100 % in one short line.
- Suggest the smallest change that gets every order done on time, for example "2 more printers", and calculate it with the same planner. Try one more printer (up to 8), one more person, then longer hours (up to 12 a day), then combinations. If nothing is enough, say so and show the option that helps most, with its new date.
- Every change updates the plan, the board and the hall at once.

HONESTY
- Start with four sample orders, at least one of them late, and label them as samples. Label every estimate. Do not invent prices or product facts.

BEFORE YOU FINISH
- Check the planner by hand with one small order and show me the calculation.
- Check that every button works and that no text overlaps on a 390 px wide screen.
- Tell me briefly what is calculated and what is only animated.
```
