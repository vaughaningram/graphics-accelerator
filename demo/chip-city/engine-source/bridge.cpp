// Thin WebAssembly register/clock bridge for the Verilator-generated model.
#include <cstdint>
#include <emscripten.h>
#include "Vweb_pipeline.h"
#include "verilated.h"

namespace {
VerilatedContext context;
struct SingleThread { SingleThread(){ context.threads(1); } };
SingleThread singleThread;
Vweb_pipeline model{&context};
uint32_t input[13] = {};
uint32_t output[5] = {};
}

extern "C" {
EMSCRIPTEN_KEEPALIVE uint32_t* rtl_input() { return input; }
EMSCRIPTEN_KEEPALIVE uint32_t* rtl_output() { return output; }

EMSCRIPTEN_KEEPALIVE void rtl_reset() {
    model.clk = 0;
    model.rst_n = 0;
    model.triangle_valid = 0;
    model.pixel_ready = 1;
    model.eval();
    model.clk = 1;
    model.eval();
    model.clk = 0;
    model.eval();
    model.rst_n = 1;
    model.eval();
}

EMSCRIPTEN_KEEPALIVE uint32_t rtl_step(int valid, int ready) {
    model.clk = 0;
    model.triangle_valid = valid != 0;
    model.pixel_ready = ready != 0;
    if (valid) {
        model.triangle_x0 = input[0]; model.triangle_y0 = input[1]; model.triangle_depth0 = input[2]; model.triangle_color0 = input[3];
        model.triangle_x1 = input[4]; model.triangle_y1 = input[5]; model.triangle_depth1 = input[6]; model.triangle_color1 = input[7];
        model.triangle_x2 = input[8]; model.triangle_y2 = input[9]; model.triangle_depth2 = input[10]; model.triangle_color2 = input[11];
        model.triangle_primitive_id = input[12];
    }
    model.eval();
    uint32_t bits = (model.triangle_ready ? 1u : 0u) |
        (valid && model.triangle_ready ? 2u : 0u) |
        (model.pixel_valid ? 4u : 0u) |
        (model.setup_active ? 16u : 0u) |
        (model.raster_active ? 32u : 0u) |
        (model.interpolation_active ? 64u : 0u) |
        (model.depth_active ? 128u : 0u) |
        (model.raster_transfer ? 256u : 0u) |
        (model.depth_transfer ? 512u : 0u) |
        (model.depth_pass ? 1024u : 0u);
    if (model.pixel_valid) {
        output[0] = model.pixel_x;
        output[1] = model.pixel_y;
        output[2] = model.pixel_depth;
        output[3] = model.pixel_color;
        output[4] = model.pixel_primitive_id;
    }
    model.clk = 1;
    model.eval();
    model.clk = 0;
    model.eval();
    return bits | (model.busy ? 8u : 0u);
}
}
