# Rooms with Blender

`blender/layout.json` is the floor plan of the whole studio: five rooms, every object with place and size in metres, and a camera point for every station. `blender/build_rooms.py` turns it into a true-to-scale blockout.

```bash
blender -b --python blender/build_rooms.py -- --out rooms --accent "#2f7bff" --preview
```

Without an installed Blender, the Python package `bpy` works too: `pip install bpy`, then `python blender/build_rooms.py -- --out rooms`.

If Blender cannot run in your environment, say so and read `layout.json` to build the same rooms directly in three.js. Never claim that Blender was used when it was not.

## From blockout to finished room
1. Run the script and look at the previews. Agree on changes in `layout.json`, not in the scene.
2. Replace the placeholders one by one with detailed models. Keep name, position and footprint. Start with what the first camera sees.
3. Real dimensions, small bevels on every visible edge, applied scale, clean normals.
4. PBR materials with roughness variation. Use textures with a clear licence, for example CC0 libraries, and note the source.
5. Light like in the `look` text of the room. Bake static light into a lightmap on a second UV set.
6. Check: nothing floating, no coplanar faces, chairs face their desks, doors and drawers have room.
7. Export one GLB per room. Aim for less than 5 MB each. Compress geometry with Meshopt and textures with WebP or KTX2.

## In three.js
- Blender (x, y, z) becomes three.js (x, z, -y). The glTF export does this for you. For values from `layout.json`, convert them yourself.
- The empties `cam_<id>` and `look_<id>` hold camera position and target of each station.
- Moving parts stay separate objects with their pivot at the joint: robot arms, wheels, doors, printer head.
- Screens are flat planes. Draw them at runtime on a canvas texture, so they show real results.
- Load a room only when it is opened.
