# Chip City: live graphics pipeline demo

From the repository root, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory demo/chip-city/dist
```

Open [localhost:8000](http://localhost:8000) in Chrome, Edge, or Firefox.
On Windows, use `py -3` in place of `python3` if needed. There is no install,
login, or internet connection required once you have this branch. Do not open
`index.html` directly from disk: WebAssembly loads as a separate file over HTTP.

## Demo flow

1. Open Chip City and let it orbit. Pause **Auto-rotate** before discussing a
   frame. Use **Left** and **Right** to show a fresh render, not playback.
2. At the opening pose (reload to reset), toggle **Near first**. The final
   image is the same: near-first writes 1,624 pixels, far-first writes 3,992.
   That is 59% fewer writes for this pose, not a claim of 59% faster rendering.
3. Toggle **Show RTL depth** to see how visibility changes across the scene.
4. For a design review, use **Single triangle**, **0.1× speed**, and **Clock
   signals**. Hold pixel ready low to show output backpressure, then release
   it to accept the pending pixel. The counters count transfers, not valid
   cycles spent waiting.

## Design review

JavaScript generates and projects geometry into screen space. The RTL takes
over at triangle setup, rasterizes coverage, interpolates color and depth,
and performs depth testing. The browser copies accepted pixels into a display
buffer; it does not run a rasterizer or a depth test. See the [RTL source
and pipeline description](../../README.md) and the [WASM bridge](engine-source/).

The 64 × 64 demo is functional RTL simulation, not an FPGA build, a hardware
benchmark, or a claim about timing closure. Projection and the color
framebuffer are host-side. The current beta does not implement programmable
shading or blending.

## Verification

From this directory with Node.js (no npm packages):

```sh
node tests/pace.mjs
node tests/mesh.mjs
node tests/city.mjs
bash tests/city-parity.sh  # requires Icarus Verilog
```

The parity test checks each of 26,055 city cycles against a separate
Icarus simulation, including input/output handshakes, pixel XY/RGBA/depth/ID,
and depth-test outcomes. Tests also check paused output under backpressure,
a different viewing angle, and identical final buffers in both draw orders.
The opening pose submits 254 triangles and reports 3,308 depth rejects with
near-first ordering. See [the recorded counters](rtl-counters.json) and
[the opening frame](opening-view.png). The image is a backup, not a render
input. The repository also includes a [pre-recorded RTL showcase](../../docs/media/rtl_demo_reel.mp4)
if live presentation is unavailable.

See [build instructions](engine-source/README.md) to regenerate the WASM
simulator from SystemVerilog.
