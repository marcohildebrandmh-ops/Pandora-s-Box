# Production planning

Plan in hours from now. Keep the planner a pure function: orders and settings in, schedule out.

## Input
- Order: product, quantity, already finished, parts per plate, due date
- Product: print hours, filament colours or materials, weight
- Settings: printers, automatic part removal, people, working hours, Saturday work, scrap rate, minutes for plate change, material change, assembly, inspection and packing

## Steps
1. Parts to start = `ceil(open quantity / (1 - scrap))`.
2. Sort orders by due date.
3. Give each job to the printer that can start first. Prefer a printer that already has the right material.
4. Plate change: with automatic removal it takes minutes at any time. Without it, the printer waits for a person.
5. Material change is manual work and only happens during working hours.
6. Finished parts queue for manual work. Capacity = people x working hours.
7. An order is done when its last part is packed. Late = days after the due date.

Use a real calendar: weekdays, public holidays of the user's region, working hours. Printers run through the night.

## Output
Finish date and delay per order, load of printers and people, the bottleneck, material per colour, and the list of jobs for the chart and the CSV file.

## Suggesting a fix
Try single changes with the same planner: one more printer, one more person, Saturday work, longer hours, automatic removal. Suggest the smallest change that makes everything punctual. If none does, show the one that helps most, with the new date.

## Checks with known results
- 1 printer, 10 parts of 2 h, no scrap, automatic removal with 0 min: printing ends after 20 h.
- 2 printers, same order: 10 h.
- 10 % scrap on 9 good parts: 10 parts are started.
- Doubling the printers must never make an order later.
