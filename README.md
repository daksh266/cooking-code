# Cooking Code

A simple table booking site for a small restaurant. Pick a date, a time, and how many people are coming, and the site finds a free table.

Bookings are saved in your browser only. They stay on your computer and are not shared with anyone else.

The whole site looks like the inside of one tiny restaurant: green tables, honey chairs, an oak floor, and candlelight in the evening. The 3D scenes and the pages use the same colours, and the time you pick lights both of them, from daylight at lunch to candlelight late at night.

- **Book a table** shows your table through an arched window. Choose how many people with the row of chairs, and a little guest walks in to sit on each one. Pick a day from the strip of the next two weeks, then a time. Full times are crossed out. Every booking gets a short reference, such as `CC-4F7K`, and a ticket you can download as a picture to keep on your phone.
- **Bookings** shows one day at a time as reservation tickets, with a timeline of the evening for each table. Download a booking's ticket again, or cancel it in place, without a pop-up.
- **Tables** shows the whole dining room as a 3D diorama. Bars show how busy each half hour is; pick one to watch the light change and the guests arrive. On closed days the chairs go up on the tables.

If your browser cannot draw 3D, the pages show flat drawings and lists instead, and everything still works.

## Opening hours

Bookings last 90 minutes and must end by closing time.

| Day | Opens | Closes |
|-----|-------|--------|
| Monday | Closed | Closed |
| Tuesday | 17:00 | 22:00 |
| Wednesday | 17:00 | 22:00 |
| Thursday | 17:00 | 22:00 |
| Friday | 12:00 | 23:00 |
| Saturday | 12:00 | 23:00 |
| Sunday | 12:00 | 21:00 |

## Tables

A party is given the smallest free table that seats them.

| Table | Seats |
|-------|-------|
| Table 1 | 2 |
| Table 2 | 2 |
| Table 3 | 4 |
| Table 4 | 4 |
| Table 5 | 6 |
| Table 6 | 8 |

The two tables above are the source of truth for people reading this page. The app reads [`data/hours.json`](data/hours.json) and [`data/tables.json`](data/tables.json), and `npm run check` makes sure they say the same thing.

## What is inside

| Path | What it contains |
|------|------------------|
| [`index.html`](index.html), [`bookings.html`](bookings.html), [`tables.html`](tables.html) | The three pages: book a table, see the bookings for a day, and see which tables are free |
| [`css/`](css) | The styles. `tokens.css` holds the colours, shapes, and motion, `components.css` the shared pieces, and there is one file for each page |
| [`fonts/`](fonts), [`img/`](img) | The two fonts, and the icons as one SVG sprite |
| [`data/`](data) | The opening hours and the tables |
| [`js/features/booking/rules/`](js/features/booking/rules) | The booking rules, such as clashes, opening hours, choosing a table, and booking references |
| [`js/features/booking/state/`](js/features/booking/state) | Saving bookings in the browser, and one place the screens ask for data |
| [`js/features/daysheet/`](js/features/daysheet) | Plain functions for one day: the timeline, what each table is doing, and whether the restaurant is open |
| [`js/features/ticketcard/`](js/features/ticketcard) | The ticket a guest can download. `card.js` draws it as an SVG and has tests, and `download.js` saves it as a PNG |
| [`js/features/scenery/`](js/features/scenery) | The chairs, tables, candles, plants, and lights that both 3D scenes are built from |
| [`js/features/tablepreview/`](js/features/tablepreview) | The 3D table on the booking page. `seating.js` and `guest-path.js` are plain functions with tests, and `scene.js` and `guest.js` draw it with Three.js |
| [`js/features/floorplan/`](js/features/floorplan) | The 3D dining room on the Tables page. `layout.js` and `lighting.js` are plain functions with tests, and `scene.js` draws it |
| [`js/shared/`](js/shared) | The palette the 3D scenes share with the CSS, formatting, and the page pieces in `ui/`, such as the day strip, tickets, and table drawings |
| [`vendor/three/`](vendor/three) | A copy of the Three.js library, so the site does not depend on anyone else's server |
| [`tests/`](tests) | Tests for the rules, the day sheet, the floor plan layout, and a check that the 3D palette matches the CSS |
| [`scripts/`](scripts) | `check-data.mjs`, which compares this page with the data files |

## Run it

To see the site on your own computer, run `python3 -m http.server 8000` in the project folder and open http://localhost:8000. The pages use JavaScript modules, which browsers only load from a web server.

## Run the checks

You need Node 20 or newer.

```
npm test
npm run check
```

## License

Released under the [MIT License](LICENSE).
