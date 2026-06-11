# Smart Pathfinder

An interactive algorithm education and visualization tool that lets you watch Dijkstra's, A*, Greedy Best-First, and BFS pathfinding algorithms explore in real time — both on a grid and on real road networks.

## What it does

- **Grid Mode:** Draw walls, set weights, generate mazes, and watch algorithms explore step-by-step. Compare two algorithms side-by-side on the same maze.
- **Map Mode:** Click anywhere on Earth to fetch real road data from OpenStreetMap (via Overpass API). The algorithms run on actual streets — you see Dijkstra's radiate through city blocks and A* bias toward the destination on real roads.
- **Controls:** Play, pause, step forward/back, variable speed, instant finish. Keyboard shortcuts for everything.

## How to run

Open `index.html` in any modern browser. No build step, no dependencies to install, no API keys required. Everything runs client-side.

## Architecture

```
Graph (abstract interface)
  ├── GridGraph  — 2D grid with walls, weights, maze generation
  └── RoadGraph  — Overpass API → spatial-hash intersection graph

Algorithms (generators yielding Frame objects)
  ├── Dijkstra's Algorithm
  ├── A* Search
  ├── Greedy Best-First Search
  └── Breadth-First Search

Animator  — requestAnimationFrame pump, play/pause/step, frame history

Renderer
  ├── GridRenderer  — CSS grid of colored divs
  └── MapRenderer   — Leaflet markers and polylines

UI  — Controls, stats, keyboard shortcuts, mode tabs, legend

script.js  — Orchestrator wires everything together
```

## Files

| File | Purpose |
|------|---------|
| `index.html` | Application shell, DOM containers, CDN links |
| `style.css` | Dark theme, node states, animations, responsive layout |
| `script.js` | Orchestrator — creates and wires all components |
| `graph.js` | Abstract Graph base class |
| `grid.js` | GridGraph — 2D grid model, walls, weights, Recursive Division maze |
| `roadgraph.js` | RoadGraph — Overpass API queries, spatial hashing, haversine weights |
| `algorithms.js` | Four algorithm generators (Dijkstra, A*, Greedy BFS, BFS) |
| `animator.js` | Frame pump engine — play, pause, step, finish, frame history |
| `renderer-grid.js` | GridRenderer — CSS grid DOM with wall-painting interactions |
| `renderer-map.js` | MapRenderer — Leaflet initialization, marker batching, polyline animation |
| `ui.js` | UI controller — controls, stats, keyboard shortcuts, search |

## Keyboard shortcuts

| Key | Action |
|-----|--------|
| Space | Play / Pause |
| R | Reset |
| 1–4 | Select algorithm |
| C | Toggle comparison mode |
| W | Wall draw tool |
| E | Eraser |
| S | Drag start node |
| D | Drag end node |
| →/← | Step forward/back |
| ? | Help panel |

## Data sources (Map Mode)

- **Road data:** [OpenStreetMap](https://www.openstreetmap.org/) via [Overpass API](https://overpass-api.de/) — free, no key
- **Geocoding:** [Nominatim](https://nominatim.openstreetmap.org/) — free, 1 req/sec courtesy limit
- **Map tiles:** OpenStreetMap via Leaflet

## Browser support

Chrome, Firefox, Safari, Edge — last 2 years. No polyfills needed.
