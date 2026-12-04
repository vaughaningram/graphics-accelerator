#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
RTL="${UPSTREAM:-../../..}/rtl"
mkdir -p .build
FLAGS=(); VVP_FLAGS=()
if [[ -n ${IVERILOG_LIB:-} ]]; then FLAGS=(-B "$IVERILOG_LIB"); VVP_FLAGS=(-M "$IVERILOG_LIB"); fi
node parity.mjs
"${IVERILOG:-iverilog}" "${FLAGS[@]}" -g2012 -s parity_tb -o .build/parity.vvp \
    parity_tb.sv web_pipeline.sv "$RTL/graphics_accelerator/graphics_accelerator_beta.sv" \
    "$RTL/triangle_setup/triangle_setup_beta.sv" "$RTL/rasterizer/rasterizer.sv" \
    "$RTL/interpolation/fragment_interpolator.sv" "$RTL/depth/depth_test.sv"
"${VVP:-vvp}" "${VVP_FLAGS[@]}" .build/parity.vvp > .build/parity.log
node parity.mjs .build/parity.log
