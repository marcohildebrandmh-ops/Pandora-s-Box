# Platform and structure

Look up the current limits of the platform before you build. They change.

## Claude artifacts
- Pages run in a sandbox. Load scripts only from the allowed CDNs, such as cdn.jsdelivr.net or cdnjs.cloudflare.com. Requests to other servers are blocked.
- Embed images as data URIs or ship them as files of the artifact, if the environment allows several files.
- `alert`, `confirm`, `prompt`, `window.print` and direct downloads do not work. Build dialogs into the page.
- Camera, microphone, saved data, file saving, AI answers and connectors work only if the account offers them as a capability. Check first, and keep the page useful without them.
- Browser storage can be missing. Wrap it in try/catch.
- A page is private until its owner shares it.

## Other chat assistants
Build one self-contained HTML file. The user can save it and open it in any browser. Do not promise saved data or connectors.

## Structure
- Small: one HTML file with the calculation part clearly separated.
- Large: `core/` for calculations without drawing code, `js/` for scene and panels, `rooms/` for models. Load a room only when it is opened.
- Run the `core/` files outside the browser to test them.

## Performance on tablets
- Render on demand: draw only while something moves.
- Pixel ratio at most 2, and lower it if frames take too long.
- Use instancing for repeated parts such as printers, spools and stones.
- Bake light for static rooms if you have a modelling tool. Otherwise use one shadow-casting light, an environment map and soft contact shadows.
- Compress large models. Dispose of geometry and textures that are no longer used.
- Cap the time step (for example 0.05 s), so nothing jumps after a pause.
