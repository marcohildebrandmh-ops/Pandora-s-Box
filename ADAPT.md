# Make it yours

You do not have to write code. Give the template to an AI and tell it what you want.

## The prompt

Copy the box, fill in the brackets, attach your logo and your STL files.

```text
Take the studio template in the folder "studio" of this repository and turn it into my studio. Do not rebuild it from scratch: the rooms, the robot arm, the robots, the slicer, the tests, the factory plan and the manufacturer desk already work. Read studio/README.md first.

MY STUDIO
- Name: [name]
- Tagline on the workshop wall: [text]
- Accent colour: [hex code, or "take it from my logo"]
- Logo: [attached file, or "make a simple one"]
- Language: [language], number format: [en-GB, de-DE, en-US ...], currency: [symbol]
- Printer: [model and bed size]
- Products: [name, material, attached STL files, what is still to do]
- Filament spools: [material, colour, price per kg]

WHAT TO DO
1. Put my logo into studio/media/ and my STL files into studio/models/ (millimetres, Z up).
2. Change studio/config.js. That covers name, colour, logo, products, prices and assumptions.
3. If I want another language, translate the texts in studio/index.html, studio/js/ and studio/core/. Keep the identifiers.
4. Remove the sample products I do not need. Never invent prices, weights or facts about my products. Ask me, or label it as an estimate.
5. Test it: open every room and every station, press the buttons, look at screenshots, check the browser console.
6. Publish the folder "studio" as a private Claude artifact, or tell me how to open it.

Then ask me what I want to add next.
```

## What you can ask for next

- "Move the packing station next to the printer." The floor plan is in `skill/virtual-factory/blender/layout.json`.
- "Add a laser cutter station with its own panel."
- "Replace the sample orders in the factory by mine."
- "Add an office with a floor planner."
- "Connect my quote form."
