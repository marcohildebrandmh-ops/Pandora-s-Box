# Manufacturer desk

## Design check on the mesh
- **Wall thickness:** spread test points over the surface by area. From each point cast a ray into the material, against the surface normal. The distance to the first surface that faces the other way is the wall thickness. Ignore hits on faces that are not roughly opposite. Use a bounding volume tree.
- Report the thinnest 1 % and the share of the surface below the limit. A single thin edge is not a thin wall.
- **Overhang (FDM):** share of downward faces flatter than 45°, without the faces on the print bed, in print orientation.
- **Tool access (CNC):** share of the surface that can be reached from at least one of the six main directions.
- **Undercuts (moulding):** share of the surface that is free along one pull axis. Also check draft angles.
- **Size:** compare sorted dimensions with the build volume.
- Colour the result on the model: red below the limit, yellow close to it.

Test it first on a solid block and on an open box with a known wall.

## Limits
Starting values from public guidelines. Vendors differ, so use the stricter value and let the manufacturer decide.

| Process | Minimum wall | Typical tolerance | Build volume in mm |
|---|---|---|---|
| FDM | 0.8 mm | ±0.5 %, at least ±0.5 mm | depends on the printer, often 200 to 300 per side |
| SLS nylon | 1.0 mm | ±0.3 %, at least ±0.3 mm | about 300 x 300 x 300 |
| MJF nylon | 1.0 mm | ±0.3 %, at least ±0.3 mm | about 380 x 285 x 380 |
| SLA resin | 1.0 mm unsupported, 0.5 mm supported | ±0.3 %, at least ±0.3 mm | about 145 x 145 x 175 on desktop machines |
| CNC metal | 0.8 mm | ISO 2768 fine, for example ±0.15 mm at 30 to 120 mm | depends on the machine |
| Injection moulding, ABS | 1.1 to 3.6 mm, as even as possible | about ±0.25 mm | depends on the press |

Draft for moulding: about 2° in most cases, 0.5° as the minimum.

Sources: [Hubs, thin walls](https://www.hubs.com/knowledge-base/dfm-tips-for-3d-printed-parts-with-thin-walls/), [Hubs, manufacturing standards](https://www.hubs.com/manufacturing-standards/), [Hubs, geometry restrictions](https://hubs.com/knowledge-base/3d-printing-geometry-restrictions), [Protolabs, moulding guidelines](https://www.protolabs.com/services/injection-molding/plastic-injection-molding/design-guidelines/).

## Verdict
Three levels: works, works with changes, not possible. Each finding names part, measured value and limit.

## Quote
- Write a request with part, dimensions, volume, process, material, quantity, tolerance and finish. The user sends it.
- With an official connector or MCP server: read its tool descriptions first and never guess fields. Say which file goes where before the upload. Never order automatically. Show price, currency, validity, minimum order and delivery area as returned.

## Inspection
Compare each measured dimension with its target and tolerance. Report target, actual, deviation, tolerance and verdict. Keep the manufacturer's comments with it.

## Learning from real parts
Store process, material, geometry features, target and measured values. Leave out names and models. Sharing is off until the user turns it on. With few parts, show the data and draw no conclusions.
