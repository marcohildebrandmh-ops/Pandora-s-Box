# Physics with sources

Use SI units inside, readable units on screen. Show the assumptions in the panel.

## Strength
- Beam check: cantilever stress `6FL / (bh²)`, deflection `FL³ / (3EI)` with `I = bh³/12`. Use it to test any finite-element code.
- Printed parts are weaker across the layers. Use separate values for both directions and name the source.
- Safety factor = strength / highest stress. Say that stress peaks at sharp corners depend on the mesh.

## Drop test
- Impact speed `v = sqrt(2gh)`. Average deceleration in g = drop height / stopping distance.
- The padding stops the product over only a part of its thickness. Peak values are higher than the average, so use a shape factor and state it.
- Compare with the fragility of the product. If it is unknown, let the user enter it.
- Check: 0.8 m drop and 20 mm stopping distance give 40 g on average.

## Legged robot
- Power = standby power + `m g v x (walking cost x terrain factor + sin(slope) / efficiency)`.
- Standby: about 6 W per kg, derived from Spot (605 Wh, 180 minutes standby, 32.5 kg).
- Walking cost at the battery without electronics: about 0.5 (ANYmal D 0.53, Tytan 0.47).
- Terrain factor: firm track 1.1, uneven ground 1.28, loose sand 2.1. Measured on humans; using it for robots is an assumption.
- Joint torque = foot force x horizontal distance to the joint. In a trot the peak force per leg is higher than a quarter of the weight. For half-sine contact with duty factor D: `F = m g / 4 x pi / (2D)`.
- Datasheet limits for comparison: Spot 30° slope and 300 mm steps, Unitree Go2 30 to 40° and about 15 to 16 cm.

Sources: [Spot data sheet](https://bostondynamics.com/wp-content/uploads/2020/05/spot-spec-sheet.pdf), [ANYmal and Tytan energy data](https://www.arxiv.org/pdf/2509.06342), [Unitree Go2](https://www.unitree.com/go2), [walking on uneven ground, Voloshina 2013](https://pmc.ncbi.nlm.nih.gov/articles/PMC4236228), [Pandolf terrain factors](https://en.wikipedia.org/wiki/Pandolf_equation).

## Wheeled robot
- Drive force = `m g (sin(slope) + c x cos(slope)) + m a`. Torque per wheel = force x wheel radius / number of driven wheels.
- Rolling resistance c: about 0.02 on a firm track, 0.2 to 0.4 in loose sand.
- Slip if drive force > friction x load on the driven wheels. Rubber on concrete: 0.6 to 0.85 dry, 0.45 to 0.75 wet. Use the lower value.
- A robot with a fixed base tips when `tan(slope) > half wheelbase / height of the centre of mass`.

Source: [friction](https://www.engineeringtoolbox.com/friction-coefficients-d_778.html) and [rolling resistance](https://www.engineeringtoolbox.com/rolling-friction-resistance-d_1303.html), Engineering ToolBox.

## Motor
Available torque falls with speed: `T = T_stall x (1 - speed / no-load speed)`, limited by the controller. Heat = current² x resistance. Stop the test when the torque is not enough or the winding gets too hot.

## Results
Always show peak value, limit and the place where it happened. A real test stays necessary.
