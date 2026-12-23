# The studio template

A finished, neutral 3D studio that runs in the browser. No build step, no API keys. Change `config.js` and it is yours.

## Rooms

| Room | What works |
|---|---|
| Workshop | Vibe console (text to part), slicer, virtual 3D printer, electronics bench with circuit check, load test (finite elements), packaging with drop test, project plan, costs |
| Lab | Robot arm with inverse kinematics, recording and replay, actuator design, material test, walking robot, balancing robot |
| Factory | Orders, printers, people, deadlines, robots that follow the plan, manufacturer desk with design check, inspection and data |
| Test field | Both robots on ramps, stairs, sand, rocks and beams, with torque, power and energy |

## Files

| Path | Content |
|---|---|
| `config.js` | **Start here.** Name, colour, logo, products, prices, assumptions |
| `media/logo.svg` | Your logo. One shape, it gets the accent colour |
| `models/*.stl` | Your parts, millimetres, Z up |
| `js/main.js` | Table of all stations with camera positions |
| `js/brand.js`, `js/signs.js` | Colour, logo and the lettering on the walls |
| `js/p_*.js` | Panels of the stations |
| `js/arm.js`, `js/fabrik.js`, `js/garten.js`, `js/gelaende.js` | Robot arm, factory hall, outdoor area, test track |
| `core/` | All calculations, without any drawing code: slicer, finite elements, planning, design check, robots, electronics |
| `rooms/` | Rooms built in Blender with baked light |
| `worker.js` | Runs slicing and strength tests in the background |

Some file and function names are German: `garten` = test field, `fabrik` = factory, `gelaende` = track, `antrieb` = actuator, `akte` = product file, `fertiger` = manufacturer.

## Start it

- **Claude:** publish this folder as an artifact. The assistant, the text-to-part console and saving across devices work only there.
- **GitHub Pages:** works in every browser. Everything except the AI functions runs, and your changes are saved in the browser.
- **On your computer:** `python3 -m http.server` in this folder, then open `http://localhost:8000`. Opening the file directly does not work.

In Claude, declare these capabilities for the artifact: `sample` (AI answers), `db` (saving), `downloads` (files), `tts` and `speech` or `dictation` (voice), `camera` (hand control).

## Good to know

- The light in the rooms is baked. The accent colour changes at once. If you move furniture, rebuild the room in Blender.
- Costs, robots and tests are calculated. Assumptions are in `config.js` or named in the panel. Simulations do not replace real tests, see the [disclaimer](../DISCLAIMER.md).
