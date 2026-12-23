// ─────────────────────────────────────────────────────────────────────────────
// YOUR STUDIO. This is the only file you need to change to make it yours.
// Ask your AI: "Take this template and adapt config.js to my company."
// ─────────────────────────────────────────────────────────────────────────────
export const CONFIG = {
  // Shown in the header, on the walls and while loading
  name: 'My Studio',
  tagline: 'VIBE MANUFACTURING STUDIO',
  labName: 'LAB',
  factoryName: 'FACTORY',
  slogan: 'BUILD WHAT YOU IMAGINE', // printed on the packaging

  // One colour, used everywhere: buttons, robots, screens, light lines
  accent: '#2f7bff',

  // A square SVG or PNG. Put your file into media/ and change the name here
  logo: 'media/logo.svg',

  // Number and date format, currency
  locale: 'en-GB',
  currency: '€',

  // The assistant at the top right. It uses Claude, so it answers only inside a Claude artifact
  assistant: { name: 'Studio Assistant', language: 'English', speech: 'en-GB' },

  printer: { name: '3D Printer', bed: [260, 260, 260] },

  // The four spools at the printer. price = net per kg, density in g/cm3
  filament: [
    { id: 'A', name: 'PETG black', color: '#1b1d20', price: 15, density: 1.27 },
    { id: 'B', name: 'PETG accent', color: 'accent', price: 17, density: 1.27 },
    { id: 'C', name: 'PETG white', color: '#f2f2ee', price: 16, density: 1.27 },
    { id: 'D', name: 'TPU red', color: '#d8221f', price: 20, density: 1.21 },
  ],

  // Your products. Put STL files (millimetres, Z up) into models/.
  // phase: 0 idea, 1 concept, 2 design, 3 prototype, 4 test, 5 packaging, 6 production, 7 market
  // filament: spool id used for the cost. color: 'accent' or any hex colour
  products: [
    {
      id: 'enclosure',
      title: 'Electronics enclosure',
      material: 'PETG',
      phase: 4,
      todo: ['Check the fit of the board', 'Test the screw bosses'],
      parts: [
        { file: 'enclosure_body.stl', name: 'Body', color: '#2b3036', filament: 'A' },
        { file: 'enclosure_lid.stl', name: 'Lid', color: 'accent', filament: 'B' },
        { file: 'enclosure_window.stl', name: 'Window', color: '#e9ecee', filament: 'C' },
      ],
    },
    {
      id: 'gear',
      title: 'Spur gear, 24 teeth',
      material: 'PETG',
      phase: 3,
      todo: ['Measure backlash', 'Endurance run'],
      parts: [{ file: 'gear_gear.stl', name: 'Gear', color: 'accent', filament: 'B' }],
    },
    {
      id: 'bracket',
      title: 'Angle bracket',
      material: 'PETG',
      phase: 5,
      todo: ['Load test with 20 kg'],
      parts: [{ file: 'bracket_bracket.stl', name: 'Bracket', color: '#2b3036', filament: 'A' }],
    },
    {
      id: 'clamp',
      title: 'Pipe clamp 25 mm',
      material: 'PETG',
      phase: 3,
      todo: ['Try on a real pipe'],
      parts: [
        { file: 'clamp_upper.stl', name: 'Upper half', color: 'accent', filament: 'B' },
        { file: 'clamp_lower.stl', name: 'Lower half', color: '#2b3036', filament: 'A' },
      ],
    },
    {
      id: 'knob',
      title: 'Rotary knob',
      material: 'TPU',
      phase: 2,
      todo: ['Check the grip', 'Choose the shaft size'],
      parts: [
        { file: 'knob_knob.stl', name: 'Knob', color: '#2b3036', filament: 'A' },
        { file: 'knob_mark.stl', name: 'Pointer', color: 'accent', filament: 'B' },
      ],
    },
    {
      id: 'hook',
      title: 'Wall hook',
      material: 'PETG',
      phase: 6,
      todo: ['Print a set of ten'],
      parts: [{ file: 'hook_hook.stl', name: 'Hook', color: 'accent', filament: 'B' }],
    },
    {
      id: 'tray',
      title: 'Desk tray',
      material: 'PLA',
      phase: 1,
      todo: ['Decide on the compartments'],
      parts: [{ file: 'tray_tray.stl', name: 'Tray', color: '#e9ecee', filament: 'C' }],
    },
    {
      id: 'wrench',
      title: 'Open-end wrench 13 mm',
      material: 'PETG',
      phase: 3,
      todo: ['Torque test'],
      parts: [{ file: 'wrench_wrench.stl', name: 'Wrench', color: '#2b3036', filament: 'A' }],
    },
    {
      id: 'cap',
      title: 'Bottle cap',
      material: 'PETG',
      phase: 2,
      todo: ['Add the thread'],
      parts: [{ file: 'cap_cap.stl', name: 'Cap', color: 'accent', filament: 'B' }],
    },
  ],

  // The two robots in the lab and on the test field. bom = parts list with estimated prices
  robots: [
    {
      id: 'robo',
      title: 'Balancing robot',
      material: 'PETG',
      phase: 3,
      todo: ['Print the covers', 'Tune the balance controller', 'Test drive'],
      bom: [
        ['Base with two wheel motors', 160],
        ['Balance controller', 45],
        ['Mast, aluminium', 55],
        ['Battery 36 V, 4 Ah', 90],
        ['Camera', 45],
        ['Computer for vision', 95],
        ['Printed covers', 30],
        ['Cables, screws, bearings', 35],
      ],
    },
    {
      id: 'scout',
      title: 'Walking robot',
      material: 'PETG',
      phase: 2,
      todo: ['Choose the joint motors', 'Print the leg shells', 'Test the gait controller'],
      bom: [
        ['12 joint motors', 960],
        ['Frame, aluminium', 140],
        ['Computer for vision', 250],
        ['360° distance sensor', 95],
        ['Camera', 45],
        ['Battery 24 V, 6 Ah', 140],
        ['Printed shells', 38],
        ['Rubber feet, cables, bearings', 60],
      ],
    },
  ],

  // Assumptions for the cost calculation. All of them can be changed
  costs: {
    vat: 19, // %
    kwh: 0.37, // price per kWh
    kw: 0.15, // power of the printer in kW
    machine: 0.08, // per printing hour
    waste: 5, // % of filament
    labourRate: 25, // per hour
    labourMinutes: 10, // per part
    margin: 50, // %
    batch: 100, // parts that carry the development cost
    developmentHours: 4, // per product
    developmentRate: 95, // per hour
    fill: 0.45, // printed share of the solid volume
    gramsPerHour: 22, // printing speed
    mouldTool: 8000, // price of an injection mould
  },

  // Flipchart: compare the classic way with working with AI. Enter your own numbers
  comparison: {
    hoursWithout: {
      Concept: 24,
      'CAD design': 90,
      Simulation: 30,
      'Prototypes and tests': 40,
      Electronics: 30,
      'Packaging and documents': 20,
    },
    hourlyRate: 95,
    hoursWithAI: 40,
    aiCostPerMonth: 100,
  },
};
