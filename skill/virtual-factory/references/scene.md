# Hall, stations and robots

## Scale
1 unit = 1 metre. Guide values: eye height 1.6 to 1.75, table 0.75, workbench 0.9, conveyor 0.8, door 2.0 to 2.1, desktop printer about 0.45 wide. Lanes at least 1.2 wide.

## Hall
- Place the machines along the flow: material, printing, take-off, inspection, packing, dispatch.
- Set the first view so that the main purpose is clear at once.
- Keep free space in front of every station for the camera.

## Station pattern
Each station has an id, a name, a camera position, a label, a tap area and a panel. When it closes, its animations stop and its temporary objects disappear.

## Camera
- Ease in and out, about one second. No sudden rolls.
- Check every camera position: no plant, pole or label in front of the subject.

## Robot arm
- Two-link inverse kinematics for shoulder and elbow, the wrist keeps the gripper upright. With upper arm a, forearm b and distance d to the target:
  `cos(elbow) = (d² - a² - b²) / (2ab)`. Clamp to -1..1 and report targets out of reach.
- Pick up: move above, go down, close, lift, move, go down, open, retreat. Attach the part only once the gripper is closed.
- Recording: store time and joint angles, not screenshots. Smooth lightly and keep the pauses.

## Walking robot
- Each foot stands still while it carries weight and swings only in between. No sliding.
- Trot: diagonal legs together, about 60 % of the cycle on the ground.
- For each step, sample the ground around the target and prefer flat spots over edges.
- Body height, pitch and roll follow the feet, with light smoothing.

## Rolling robot
- Wheel rotation = distance / wheel radius. In curves the outer wheel turns faster.
- A two-wheeled balancing robot leans into acceleration and slope. It does not tilt with the ramp.

## Virtual printer
Head and part height follow the sliced path. The part grows layer by layer; use a clipping height instead of scaling the part.
