# RTL browser engine
The browser runs a WebAssembly build of Verilator's output for the original
SystemVerilog. It does not run the Python model, look up pre-rendered pixels, or
repeat any rendering in JavaScript. The browser shim supplies vertex port data
and sink readiness, advances the modeled clock and collects valid output
transfers from the upstream design. The upstream depth RAM lives in the model.
A caller may assemble the emitted RGBA stream into a display buffer.

Kernel source: `vaughaningram/graphics-accelerator`, branch
`fragment-interpolation`, commit `88702978b57fc8ee9907e255e7a75094461a880e`.
The kernel files are `graphics_accelerator_beta.sv`,
`triangle_setup_beta.sv`, `rasterizer.sv`, `fragment_interpolator.sv`,
and `depth_test.sv`. `web_pipeline.sv` is a passive observation shim;
`bridge.cpp` contains the Verilator clock and register calls.

## Build and verify
Use Verilator 5.032, Emscripten 4.0.10, a current Node and Icarus 12.
The demo branch contains the pinned upstream RTL (or set
`UPSTREAM` to a separate checkout of the pinned commit). Run `./build.sh` and `./parity.sh`.
Standard commands are used unless `VERILATOR`, `VERILATOR_ROOT`, `EMXX`,
`IVERILOG`, `IVERILOG_LIB`, or `VVP` overrides are defined. Serve the three
`../dist/` engine files over HTTP(S), keeping them together. Use the engine from
an ES module. For browser displays, output pixel RGB values are numeric bytes.

The parity harness drives the same inputs into WebAssembly and a separate
Icarus simulation, checks cycle-by-cycle input/output and stage activity,
and exercises Q4 coordinates, clipping, depth order, degenerate inputs, and
output backpressure. It also checks that a stalled pixel remains exactly
stable, and that a fully occluded triangle emits no pixel writes.

## API
Await `createEngine()`; call `reset()` before a new scene to clear RTL state.
Each `step(triangleOrNull, ready)` advances exactly one rising clock edge.
A triangle is `{id, vertices:[{x,y,z,r,g,b,a}, ...]}` with 3 vertices.
Coordinates are pixel units quantized to signed Q4; color channels are byte
values; depth is unsigned 16-bit (smaller is closer); alpha defaults to 255.
Keep an unaccepted triangle stable until `accepted` is true. Only consume
pixel output when `events.outputTransfer` is true; `outValid` can stay high
if the caller holds ready low. The output and stage fields are sampled before
the edge; `busy` and `done` describe the resulting state. `done` denotes
a drained engine after an input was accepted; combine it with the caller's
own queue-empty condition before stopping a scene.
