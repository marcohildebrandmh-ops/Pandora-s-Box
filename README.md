# Pandora's Box

**Vibe Manufacturing Studio: the template**

> **Note:** A template to build on, not a finished product. You have to adapt it yourself and use it at your own risk. See the [disclaimer](#disclaimer).

Build your own walkable 3D studio in the browser, together with an AI assistant: workshop, lab, factory, robot test field and office.
Describe a part, print it virtually, test it, plan the production, check whether a manufacturer could make it. All inside one web page.

**Two ways to get there:**

1. **Use the template** in [`studio/`](studio). Workshop, lab, factory and test field are finished: robot arm, slicer, 3D printer, strength test, production plan and more already work. You only add your name, logo, colour and products.
2. **Build it yourself** with the prompts and the Factory Skill, if you want something different.

![The studio template](docs/template.jpg)

## What is inside

| File | What it is for |
|---|---|
| [`studio/`](studio) | **The finished template.** Runs in the browser, no build step. |
| [`ADAPT.md`](ADAPT.md) | The prompt that turns the template into your studio. |
| [`PROMPT.md`](PROMPT.md) | The full prompt to build a studio from scratch, in stages. |
| [`PROMPT-LITE.md`](PROMPT-LITE.md) | One room, one HTML file. The quickest way to try it. |
| [`skill/virtual-factory`](skill/virtual-factory) | The Factory Skill: the know-how behind the prompt, with formulas and sources. |
| [`layout.json`](skill/virtual-factory/blender/layout.json) | The floor plan: every room, object and camera with position and size. |
| [`build_rooms.py`](skill/virtual-factory/blender/build_rooms.py) | Blender script. Builds all rooms from the plan and exports them for the web. |
| [`virtual-factory.zip`](virtual-factory.zip) | The same skill, packed for upload. |

## Quick start with the template

**See it running, without any AI**

1. Click **Use this template** or **Fork** on GitHub.
2. In your copy: Settings > Pages > Deploy from a branch > `main` > Save.
3. After a minute, open `https://YOUR-NAME.github.io/YOUR-REPO/studio/`.

**Make it yours with Claude**

1. Open [Claude Code](https://claude.ai/code), also in the browser on a tablet, and connect your copy of this repo.
2. Copy the prompt from [`ADAPT.md`](ADAPT.md), fill in the brackets and attach your logo and STL files.
3. Claude changes the template, tests it and publishes it as a private artifact.

Prefer to do it by hand? Everything is in one file: [`studio/config.js`](studio/config.js).

| Function | In a Claude artifact | GitHub Pages or your own server |
|---|---|---|
| Rooms, printer, slicer, tests, robots, factory plan | Yes | Yes |
| Export of STL, 3MF, G-code, tables | Yes | Yes |
| Saving your changes | On all your devices | In this browser |
| Assistant, text to 3D part, part search | Yes | No, they need Claude |
| Hand and arm control by camera | If your account offers the camera for artifacts | Yes, over https |

## Quick start from scratch

1. Open `PROMPT-LITE.md`, copy the prompt and paste it into a new chat on [claude.ai](https://claude.ai).
2. Claude builds a small factory hall as an artifact. Open it and walk around.
3. Say what you want to change: "Make the hall bigger", "Add a second robot arm".

![A hall built with the lite prompt](docs/lite-example.jpg)

*Built with the lite prompt in a test. Yours will look different.*

## Add the Factory Skill to Claude

1. Download `virtual-factory.zip` from this repo. Do not unpack it.
2. In Claude, turn on **Code execution and file creation** in the settings, under Capabilities. Skills need it.
3. Click **Plugins** in the sidebar and upload the ZIP as a skill.
   If you still see **Customize** in the sidebar: Customize > Skills > **+** > Create skill > Upload a skill.
4. Start a new chat and write: *"Use the virtual-factory skill and build my factory."*
5. Claude asks for your name, colours and products. After that, paste `PROMPT.md`.

Custom skills work on the Free, Pro, Max, Team and Enterprise plans. Menu names change now and then. The current steps are in the [Claude Help Center](https://support.claude.com/en/articles/12512180-use-skills-in-claude).

**In Claude Code:** copy the folder `skill/virtual-factory` to `~/.claude/skills/`. This is the better choice for the full version, because it has many files.

![The five rooms as a blockout](docs/rooms.jpg)

## Build the rooms in Blender

Needs a computer with [Blender](https://www.blender.org/download/) 4.2 or newer, or Claude Code, which can run it for you.

```bash
blender -b --python skill/virtual-factory/blender/build_rooms.py -- --out rooms --preview
```

You get one `.glb` file and one picture per room. Every object is a placeholder with its real size and its final place. Ask the AI to replace them with detailed models, one by one.

Options: `--room factory` builds a single room, `--accent "#ff5a1f"` sets your colour. To move things, edit `layout.json`.

**No Blender?** Attach `layout.json` to your chat. The AI builds the same rooms directly in the browser.

## Does it work in ChatGPT or Gemini?

The template runs in every modern browser, no matter which AI you use. ChatGPT and Gemini can edit `config.js` for you. Building a studio from scratch works best in Claude, because the others show one page at a time.

| | What to use | Limits |
|---|---|---|
| **Claude** | Full prompt and skill. The studio runs as an artifact. | Saved data, camera and connectors depend on your account. |
| **Gemini** | Lite prompt in Canvas, plus `layout.json`. | One page. Skills can be uploaded, but Canvas does not use them yet. |
| **ChatGPT** | Lite prompt, plus `layout.json`. | One page, shown as an HTML preview. Skills only in Business, Enterprise, Healthcare and Edu accounts. If the 3D view stays empty, save the file and open it in a browser. |

As of December 2026. The template was written for Claude; Gemini and ChatGPT were not tested.

## What you can build

- **Workshop:** text to 3D part, slicer, virtual 3D printer, electronics bench, strength test, packaging with drop test
- **Lab:** robot arm you can teach, material and ball tests
- **Test field:** robots on ramps, stairs, sand and rocks, with torque and power
- **Factory:** orders, printers, people, deadlines, and a plan that recalculates
- **Manufacturer desk:** design check, quote request, inspection of delivered parts
- **Office:** floor planner, your documents as books, links to your apps
- **Assistant:** ask questions, open stations, add orders

The office is part of the floor plan and the full prompt, but not of the finished template. A studio from scratch takes many rounds, not one prompt.

## Good to know

- **No API keys.** The template needs none. Never paste a key into a page or a repo.
- **Private first.** An artifact in Claude is only visible to you until you share it. Check for private photos, names and prices before you do.
- **Usage limits.** Large builds use a lot of your plan's allowance.

## Disclaimer

**Use at your own risk.** This template comes as it is, without any warranty.

- **You have to adapt it yourself.** Your printer, material, machines, products and local rules are different. Check every setting and every value before you use it.
- **We accept no liability**, as far as the law allows, for damage of any kind. That includes failed or faulty prints, damaged printers, machines or robots, injuries, fire, data loss, costs, and orders placed with manufacturers.
- **AI makes mistakes.** Generated models, G-code, circuits, code, plans and calculations can be wrong. Have them checked by someone qualified where safety matters.
- **Check G-code before every print** and never leave a printer or robot running unattended because a simulation looked fine.
- **Not for safety-critical parts**, such as load-bearing, medical, automotive, aviation or child-safety parts, without professional testing and approval.
- Names of companies and products belong to their owners. This project is not affiliated with or endorsed by them.

The full terms are in the [license](LICENSE) and in [DISCLAIMER.md](DISCLAIMER.md).

## License

[MIT](LICENSE). Copy it, change it, build on it. Third-party parts are listed in [THIRD-PARTY.md](THIRD-PARTY.md).
