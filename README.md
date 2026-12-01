# Diagram Tests

The same interactive card-and-edge diagram, built five ways so the libraries can be compared side by side. Each implementation has its own route, linked from a shared navigation bar.

Built with Next.js 16, React 19, Tailwind CSS 4, and TypeScript.

## Implementations

| Route         | Library    | Approach                                            |
| ------------- | ---------- | --------------------------------------------------- |
| `/`           | D3.js      | SVG, with D3 for zoom, drag, and edge paths         |
| `/react-flow` | React Flow | React node and edge components                      |
| `/jointjs`    | JointJS    | SVG model and view, with React cards mounted inside |
| `/rete`       | Rete.js    | Node editor with the React plugin                   |
| `/canvas`     | Canvas 2D  | Immediate-mode drawing on a `<canvas>` element      |

The diagram supports dragging cards, connecting and deleting edges, panning, and zooming.

## Getting started

Requirements: Node.js 20 or later and npm.

```bash
npm install --legacy-peer-deps
npm run dev
```

`--legacy-peer-deps` is required because the Rete.js v2 packages declare peer dependencies that conflict with the current React version.

Open [http://localhost:3000](http://localhost:3000) to view the diagrams.

## Scripts

| Command         | Description                  |
| --------------- | ---------------------------- |
| `npm run dev`   | Start the development server |
| `npm run build` | Create a production build    |
| `npm run start` | Serve the production build   |
| `npm run lint`  | Run ESLint                   |

## Project structure

```
app/
  layout.tsx                          Root layout with the shared navigation
  page.tsx                            D3 diagram (/)
  react-flow/ jointjs/ rete/ canvas/  One route per implementation
  components/
    layout/DiagramNav.tsx             Navigation between diagrams
    flow/                             Shared data, geometry, card markup, and edge menu
    react-flow/ jointjs/ rete/ canvas/  Renderer for each library
docs/
  diagram-library-comparison.md       Comparison, ranking, and licenses
```

The shared modules in `app/components/flow/` (data, geometry, `FlowCard`, `EdgeMenu`) keep the five renderers identical in content, so the differences come from the libraries.

## Documentation

- [Diagram library comparison](docs/diagram-library-comparison.md): compares the five implementations, ranks them, summarizes licenses, and gives a recommendation. The recommendation is D3.

## Licenses

- D3: ISC
- React Flow (`@xyflow/react`): MIT
- JointJS core (`@joint/core`): MPL-2.0
- Rete.js packages used here: MIT
- Canvas 2D: browser API, no license

See the [licenses section](docs/diagram-library-comparison.md#licenses) for conditions and details. This is a technical summary, not legal advice.

## Learn more

- [Next.js documentation](https://nextjs.org/docs)
- [D3.js](https://d3js.org)
- [React Flow](https://reactflow.dev)
- [JointJS](https://www.jointjs.com)
- [Rete.js](https://retejs.org)
