# Diagram Library Comparison

## Summary

- **Goal:** build the same interactive card-and-edge diagram with different libraries, then choose the one to use for this kind of project.
- **Top priority:** full customization. The team must be free to build any visual or behavior without fighting the library.
- **Ranking:** D3 first, then Canvas, React Flow, JointJS, and Rete.js. D3 and Canvas gave the best visual results and full freedom. D3 needs less code than Canvas.
- **Recommendation:** **D3.** It gives the best visual result, full customization, and less code than Canvas. Use Canvas only when the scene is too large for DOM-based rendering. Use React Flow when lower visual fidelity is acceptable in exchange for React-native nodes and edges.

## What is compared

Each library has its own route, linked from the shared navigation. Data, theme, edge geometry, card markup, and the edge menu are shared, so the differences come from the libraries.

| Route         | Library            | Renderer                                       | Renderer lines            |
| ------------- | ------------------ | ---------------------------------------------- | ------------------------- |
| `/`           | D3.js              | SVG, with `foreignObject` for HTML cards       | 212                       |
| `/react-flow` | React Flow         | React node and edge components                 | 190                       |
| `/jointjs`    | JointJS            | SVG model and view, with mounted React content | 319                       |
| `/rete`       | Rete.js            | Node editor with React plugin                  | 304                       |
| `/canvas`     | Canvas 2D (native) | Immediate-mode `<canvas>` drawing              | 233 + 291 (`drawFlow.ts`) |

Line counts cover only the renderer files. They show the glue code each library needed, not quality.

## Evaluation criteria

In priority order:

1. **Full customization freedom:** any visual or behavior can be built without fighting the library.
2. **Reusable React cards:** the card is a React component other diagrams can reuse.
3. **Interaction support:** drag, connect, select, delete, pan, and zoom. This counts only if it does not limit customization.
4. **Code volume:** renderer code needed for the same behavior.
5. **Scale:** behavior with many nodes and edges.
6. **Accessibility:** nodes and edges are DOM elements that tools can address.
7. **React fit:** how cleanly the library works with React 19 and StrictMode.

## Ranking at a glance

| Rank | Option           | Customization freedom | Renderer lines | Result in this project                                 |
| ---- | ---------------- | --------------------- | -------------- | ------------------------------------------------------ |
| 1    | D3               | Full                  | 212            | Best visual result of the implementations.             |
| 2    | Canvas 2D        | Full                  | 524            | Good visual result, but about 2.5 times D3's code.     |
| 3    | React Flow       | High, inside nodes and edges | 190     | Less close to the expected result than D3 and Canvas.  |
| 4    | JointJS          | High, with more work  | 319            | Visual result was less close to the expected result.   |
| 5    | Rete.js          | Medium-high           | 304            | Editor model is fixed, which constrains visuals.       |

## Library notes

### D3.js (`/`)

D3 computes zoom, drag, and edge paths. React renders the SVG, and each card is an SVG `foreignObject` holding the shared HTML card.

- **Freedom:** full. Any SVG or HTML can go anywhere.
- **Pros:** exact control of every pixel. Plain SVG output. Few dependencies.
- **Cons:** every interaction (connect, select, delete, hit testing, z-order) is project code. Keeping D3 DOM updates in sync with React is the most error-prone part.

### Canvas 2D (`/canvas`)

Canvas draws every card, edge, and handle with `CanvasRenderingContext2D`. There is no DOM per card.

- **Freedom:** full. Any effect the 2D API supports is possible.
- **Pros:** no library dependency. Scales well with many nodes because cost does not grow with the DOM. Visual result is close to D3.
- **Cons:** layout, text wrapping, hit testing, and interaction are all manual. Content is not accessible to DOM tools. It is the largest renderer (524 lines across two files), about 2.5 times D3.

### React Flow (`/react-flow`)

React Flow (`@xyflow/react`) renders nodes and edges as React components. The library owns the viewport, dragging, handles, and selection.

- **Freedom:** high. Nodes and edges accept any React markup, styling, or state. The library's wrapper elements, handle placement, and viewport layering are the limits, and CSS and custom components can override most of them.
- **Pros:** the card is a plain React component. Interaction is provided by the library. It fits React 19 and StrictMode without lifecycle workarounds. It is the smallest renderer (190 lines). Its visual result was closer to the expected design than JointJS and Rete.js.
- **Cons:** visual control stays inside the library's structure, so some edge and handle styling needed extra work. It is React-only.

### JointJS (`/jointjs`)

JointJS (`@joint/core`) is a framework-independent diagram toolkit with a graph model, a paper view, ports, routing, and serialization.

- **Freedom:** high, with more work. Elements can use custom markup and views, but visuals are expressed through JointJS conventions. React content must be mounted into the SVG through a bridge.
- **Pros:** the strongest diagram model. Good for serialization, routing, and ports.
- **Cons:** the most renderer code (319 lines). React mounting needs careful lifecycle handling for StrictMode and unmount. In this project the result was less close to the expected design than React Flow. Some features are in the commercial JointJS+ package.

### Rete.js (`/rete`)

Rete.js is a framework for node editors and dataflow graphs, with a React plugin for rendering.

- **Freedom:** medium-high. Nodes are React components, but the editor model (typed sockets, connections, plugin pipeline) is fixed.
- **Pros:** strong fit for dataflow and visual programming.
- **Cons:** concepts heavier than a card diagram needs. Default socket and connection styles had to be overridden. The v2 packages needed `--legacy-peer-deps`.

The npm package `canvas` (node-canvas) was rejected because it is Node.js only and cannot render in the browser.

## D3 vs Canvas 2D: code size by option

| Option                                   | Status                  | Renderer lines | Notes                                                                                                 |
| ---------------------------------------- | ----------------------- | -------------- | ----------------------------------------------------------------------------------------------------- |
| D3-1: D3 for zoom, drag, connect; React renders SVG | Implemented (`/`) | 212            | Smallest implemented option. Reuses the shared card markup.                                           |
| D3-2: D3 owns the DOM (enter/update/exit) | Not implemented | Not measured   | Expected larger than D3-1, because the shared React card would be bypassed and its markup written again. |
| Canvas-1: full redraw in `<canvas>`      | Implemented (`/canvas`) | 233 + 291      | Implements text wrapping, shape drawing, and hit testing by hand. About 2.5 times D3-1.                |
| Canvas-2: canvas for edges, DOM for cards | Not implemented        | Not measured   | Expected smaller than Canvas-1 but larger than D3-1, and needs a DOM and canvas sync layer.           |

Shared modules are excluded from all counts because every renderer uses them. Measured counts cover only the renderer files. Estimates are marked as not measured.

## Licenses

License terms come from the installed `package.json` files and from JointJS's published license page. This is a technical summary, not legal advice. Confirm with legal before shipping a commercial product.

| Library    | Package (installed version)                                                           | License | Copyleft                                                                                                          | Commercial add-on                                                                                        |
| ---------- | ------------------------------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| D3.js      | `d3` (7.9.2)                                                                          | ISC     | No                                                                                                                | None. Attribution (copyright and permission notice) is required when redistributing the license text. |
| React Flow | `@xyflow/react` (13.0.3)                                                              | MIT     | No                                                                                                                | None required. The canvas attribution link may be removed, but xyflow asks for a subscription in that case. This is a support expectation, not a license requirement. |
| JointJS    | `@joint/core` (4.3.4)                                                                 | MPL-2.0 | File-level. Modified JointJS files must stay under MPL-2.0 when distributed. Unmodified use does not require releasing the application's source. | JointJS+ is commercial, with a per-developer perpetual license. This project uses only the core package. |
| Rete.js    | `rete` (2.0.6), `rete-react-plugin` (2.1.2), `rete-area-plugin` (2.3.2), `rete-connection-plugin` (2.0.5) | MIT     | No                                                                                                                | None for these packages. Advanced plugins (`rete-structures`, `rete-scopes-plugin`) are CC-BY-NC-SA-4.0 and non-commercial only. This project does not use them. |
| Canvas 2D  | Browser API                                                                           | None    | No                                                                                                                | None                                                                                                     |

**Do you need a license to use them?** No purchase is required for any of the libraries used here:

- **D3, React Flow, Rete.js (these packages):** permissive MIT or ISC. Use is free for commercial and personal projects. Keep the copyright notice when redistributing.
- **JointJS core:** free under MPL-2.0. Commercial use is allowed. Modified JointJS files must stay under MPL-2.0 when distributed. Only JointJS+ (not used here) requires a paid per-developer license.
- **Canvas 2D:** a browser API, no license.

Licensing does not change the ranking. The conditions to track are the JointJS file-level copyleft and the Rete.js non-commercial plugins if they are added later. Canvas 2D has no dependency. The `canvas` npm package (node-canvas) is not used, so its license is out of scope.

## Recommendation

**Use D3 for this project.**

Reasons:

1. **Best visual result.** D3 and Canvas matched the expected design better than React Flow, JointJS, and Rete.js in this project.
2. **Full customization.** D3 places any SVG or HTML anywhere. Gradients, glows, clipped connectors, and the ✓ handle need no library workarounds.
3. **Less code than Canvas.** D3 needs 212 renderer lines, compared with 524 for Canvas. React Flow is smaller at 190 lines, but its result was less close to the expected design.
4. **Reusable React cards.** The shared `FlowCard` markup renders inside `foreignObject`, so the card stays a React component.
5. **License.** D3 is ISC, which is permissive and free for commercial use. It requires only the copyright notice, with no copyleft or paid tier.

**Choose Canvas** when the scene has thousands of elements and DOM cost is the bottleneck. It costs about 2.5 times D3's code and gives up DOM accessibility.

**Choose React Flow** when the design must be React components with library-managed interaction, and lower visual fidelity is acceptable.

**Choose JointJS** only if diagrams must be serialized, auto-routed, or edited with ports, and the team accepts a non-React core and the lifecycle work.

**Choose Rete.js** only for dataflow or visual-programming editors with typed sockets and graph execution.

## Notes and limits

- Performance was not measured. The scale criterion reflects rendering models, not benchmarks.
- License terms are summarized in [Licenses](#licenses). Check each library's license and commercial terms (for example JointJS+) before adopting it in production.
