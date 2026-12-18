# Hair Simulation

A real-time 3D hair simulation in the browser, built with three.js. 80 strands hang under gravity, and you can grab, drag and pin them with the mouse. You can switch between curly and straight hair, drop in a sphere for the hair to collide with, and tweak the physics from a settings panel.

**Demo:** https://chaewoniiiii.github.io/hair-simulation/

## How it works

Each strand is a chain of 20 particles. Every frame the particles are moved by gravity, then a Follow-The-Leader pass pulls each particle back to its rest distance from the one above it, so strands bend but don't stretch. This is repeated 15 times per frame to keep the chain stiff. The first particle of every strand is fixed to the root.

For rendering, the simulated points are turned into a Catmull-Rom curve, offset along a spiral to get the curly look, and drawn as a `TubeGeometry`.

An optional sphere works as a collider. For each segment of a strand, the point closest to the sphere's center is found, and if it is inside the sphere the segment is pushed back out along the surface normal. The check runs inside the constraint loop, so strands can't sink into the sphere.

The technique comes from Müller et al., *Fast Simulation of Inextensible Hair and Fur* (2012).

## Controls

| Action | Input |
| --- | --- |
| Grab a strand | Press and drag on a strand |
| Release | Let go of the mouse button (the camera resets) |
| Pin the grabbed particle | Press and release `Shift` while holding a strand |
| Rotate camera | Drag on empty space |
| Pan camera | Right mouse button drag |
| Zoom | Mouse wheel |

Strands close to the one you grab come along with it. Pinning affects the same particle index on every strand, so it works like tying the hair together at that point.

## Run locally

Requires Node.js 18 or newer.

```bash
git clone https://github.com/chaewoniiiii/hair-simulation.git
cd hair-simulation/hair_simul
npm install
npm run dev
```

Then open the address Vite prints, usually http://localhost:5173.

Other scripts:

```bash
npm run build     # production build in dist/
npm run preview   # serve the production build
```

## Settings panel

The panel in the top right corner changes the simulation while it runs. It is built with lil-gui, which ships with three.js.

| Group | Setting | Default | Notes |
| --- | --- | --- | --- |
| Shape | Curly hair | on | Switches between curly and straight strands |
| Shape | Curl radius, Curl turns | 1.5, 2 | Only used while curly hair is on |
| Shape | Strand thickness | 0.02 | Tube radius |
| Sphere collider | Show sphere | off | The hair only collides with the sphere while it is shown |
| Sphere collider | Position X, Y, Z | -5, 0, 0 | Move the sphere into the hair to push it around |
| Sphere collider | Radius | 3 | |
| Physics | Gravity | 9.8 | |
| Physics | Damping | 0.99 | Lower values slow the strands down faster |
| Physics | Constraint iterations | 15 | More iterations keep strands stiffer and cost more per frame |
| Physics | Time step | 1/18 | Size of each simulation step |
| Strands | Strand count | 80 | Rebuilds the hair when you release the slider |
| Strands | Particles per strand | 20 | Rebuilds the hair when you release the slider |
| Strands | Segment length | 1 | Rebuilds the hair when you release the slider |

There are also three buttons: **Reset hair** (rebuilds the strands with the current settings), **Unpin all** (releases particles pinned with `Shift`) and **Restore defaults**.

The default values live in the `params` object at the top of `main.js`. A high strand count gets slow, because every strand's tube mesh is regenerated each frame.

## Project layout

```
hair_simul/
  index.html       page entry
  main.js          simulation, rendering, input and settings panel
  vite.config.js   Vite config (relative base for GitHub Pages)
  package.json
.github/workflows/deploy.yml   builds hair_simul and deploys to GitHub Pages
```

`main.js` has three classes: `HairSimulation` (one strand), `Hair` (all strands and their meshes) and `Grabber` (picking and dragging).

## Known limitations

- Strands don't collide with each other, only with the sphere, and there is no friction.
- The canvas does not resize when the window size changes.

## License

Add a license here if you want one.
