<h1 align="center">Paper Seas</h1>

<p align="center">
  <em>Sail a paper pirate ship across an endless pop-up ocean.</em>
</p>

<p align="center">
  <a href="https://paper-seas.felipolis.workers.dev"><strong>⛵ Play it in your browser</strong></a>
</p>

<p align="center">
  <a href="https://github.com/felipolis/paper-seas/actions/workflows/deploy.yml"><img alt="Deploy" src="https://github.com/felipolis/paper-seas/actions/workflows/deploy.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-a0522d"></a>
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-r187-2f4f4f">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6">
</p>

<p align="center">
  <img src="docs/media/hero.jpg" alt="A paper galleon off a sandy shore by a pier, a striped lighthouse, a chapel, a cottage and a pine wood, waves of cut paper on a blue sea" width="100%">
</p>

The whole world is a pop-up book. Islands, villages, forests and the waves themselves fold up out of the page as your
ship draws near and lie down flat again in its wake, every piece a die-cut card of printed, layered paper with a thin
dark cut edge. The sea goes on forever and no two voyages are the same: each one is drawn from a seed, so a place you
sail back to is still there, just as you left it.

Go ashore and walk the captain through markets and pine woods, along streams with ducks and herons, past hens, goats and
sleeping cats. Chart the coasts you find, hunt for treasure chests on the beaches, read the bottles the tide brings in,
and watch the lanterns come on in the windows when night falls.

## A look around

<table>
  <tr>
    <td width="50%"><img src="docs/media/market.jpg" alt="The captain at a crossroads in a village of timbered cottages, a windmill and a market stall, the ship moored by the shore"></td>
    <td width="50%"><img src="docs/media/pine-stream.jpg" alt="A river winding through a pine wood under a wooden footbridge, ducks on the water and rabbits among the trees"></td>
  </tr>
  <tr>
    <td><b>Villages</b> fold up with their lanes, wells, stalls, windmills and animals, each one laid out by the seed.</td>
    <td><b>Rivers</b> wind a long way across the land from spring to spring, through woods that change colour with the biome, with footbridges to cross them.</td>
  </tr>
  <tr>
    <td><img src="docs/media/night.jpg" alt="Cottages, a chapel and a windmill at night, their windows lit warm yellow, the ship moored by the shore on a dark blue sea"></td>
    <td><img src="docs/media/meadow.jpg" alt="The captain in a meadow of blossom trees, flowering bushes, beehives and hens"></td>
  </tr>
  <tr>
    <td><b>Day turns to night</b> on its own clock, and every window and lantern lights up.</td>
    <td><b>Meadows</b> in blossom, with rocks to walk round and animals that wander off when you come close.</td>
  </tr>
  <tr>
    <td><img src="docs/media/jungle.jpg" alt="A dense jungle of palms and broadleaf trees with flowering bushes"></td>
    <td><img src="docs/media/port.jpg" alt="The galleon off a tropical coast with two piers, stilt huts, a stall and palms"></td>
  </tr>
  <tr>
    <td><b>Jungles</b> thick with palms and broadleaf trees, home to monkeys, parrots and toucans.</td>
    <td><b>Ports</b> with piers you can walk out along, and step ashore from the ship onto.</td>
  </tr>
  <tr>
    <td><img src="docs/media/chart.jpg" alt="The voyage chart: an old sea chart showing the coasts discovered so far, with their names"></td>
    <td><img src="docs/media/shipyard.jpg" alt="The shipyard: five ships to choose from and eight paper captains"></td>
  </tr>
  <tr>
    <td><b>The chart</b> fills in as you explore, naming every coast you discover.</td>
    <td><b>The shipyard</b>: five ships, each with her own build and handling, and eight captains.</td>
  </tr>
</table>

## Features

- **An endless, seeded ocean**: open sea most of all, with islands, archipelagos, villages, ports, ruins and wild
  interiors, all a pure function of the seed.
- **Everything pops up**: cards, buildings, mountains, piers and bridges unfold on paper springs as you approach, and
  what lies folded far away fades into a pencil sketch of the book.
- **Five biomes**: jungle, pine woods, blossom meadows, rocky heights and beaches, each with its own trees, ground
  cover, colours, streams and animals.
- **A ship with weight**: inertia, sails set by steps, a heel into the turn; five ships that each handle differently.
- **Go ashore**: walk the captain along roads and lanes, onto piers and over bridges; the animals react to you.
- **Life everywhere**: whales, dolphins, turtles, sharks and the odd kraken at sea; gulls, flocks, butterflies,
  fireflies, falling leaves, rain and mist on land.
- **A day and night cycle** with lit windows and lanterns, and a synthesised felt-piano score with paper sounds.

## Controls

| Key | Action |
| --- | --- |
| W / S | Raise / lower sails (furled → courses → all sails) |
| A / D | Helm (port / starboard) |
| S with sails furled | Back-paddle |
| F | Go ashore by a coast or onto a pier (walk with WASD or click / tap where to go, Shift to run, a tap of Ctrl to stroll slowly); F again by the ship to go back aboard |
| E / Tab | Voyage chart (drag to pan, wheel to zoom) |
| Mouse wheel | Zoom |
| T | Day ↔ night (the clock runs through the evening or the morning) |
| V | Change view (journey, close, wide, low, postcard); ashore, WASD always walks along the screen |
| M | Music off / on (the paper, the steps and the sea play on) |
| Esc | Pause menu, shipyard and a new voyage |

Sail close to an island to discover it, and nose the bow onto a beach that has a chest to find its treasure. Your
progress is kept in your browser.

## Run it locally

Vite + TypeScript + Three.js, no framework. You need Node 22.18 or later (the art tools import TypeScript straight into
Node; CI builds on Node 24).

```bash
npm install
npm run dev      # http://localhost:5180
npm run build    # typecheck + production build in dist/
npm run check    # typecheck + dead-code check + rules check
```

Changing the code? [AGENTS.md](AGENTS.md) has the rules every change follows (and what "done" means).

The art tools (`npm run art:cut` and `tools/`) and the world QA (`node tools/qa/world-qa.mjs 1234,7,42`, against the
running dev server) drive Microsoft Edge headless; the model builds need Blender 5.3. The screenshots above come from
`node tools/media/screenshots.mjs`.

## How it's made

Paper Seas is made to look like a real pop-up book on a table: every sprite is a die-cut card of layered paper with its
cut edge printed, the buildings, ships and mountains are real hinged paper models built in Blender, the ground is one
flat sheet cut to the shore, and the light, shadows, haze and tilt-shift blur are paper's.

- [How it works](docs/how-it-works.md): the code's layout, the rules the world follows (what stands up and when,
  biomes, collisions, light, life, the camera) and the world QA.
- [The art pipeline](docs/art-pipeline.md): how the cards are generated and cut, and how the buildings, ships,
  captains and mountains are built.

## Deploy

The game is a static site served by Cloudflare Workers (`wrangler.jsonc`: `dist/` as its static assets). The `Deploy`
workflow (`.github/workflows/deploy.yml`) runs the checks (`npm run check`) and builds every pull request, and on every
push to `main` also deploys with `wrangler deploy`. It needs two repository secrets: `CLOUDFLARE_API_TOKEN` (a token
made from the "Edit Cloudflare Workers" template) and `CLOUDFLARE_ACCOUNT_ID`.

## License

[MIT](LICENSE).
