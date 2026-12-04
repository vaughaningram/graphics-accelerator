#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
u="$(realpath "${UPSTREAM:-../..}")/rtl"
compile_flags=()
runtime_flags=()
if [[ -n ${IVERILOG_LIB:-} ]]; then
  compile_flags=(-B "$IVERILOG_LIB")
  runtime_flags=(-M "$IVERILOG_LIB")
fi
sed 's/%0d %0d %0d %0d %0d %0d %0d %0d "/%0d %0d %0d %0d %0d %0d %0d %0d %0d "/;s/depth_active, depth_transfer);/depth_active, depth_transfer, depth_pass);/' engine-source/parity_tb.sv > "$out/city_tb.sv"
node tests/city.mjs "$out"
"${IVERILOG:-iverilog}" "${compile_flags[@]}" -g2012 -s parity_tb -o "$out/city.vvp" "$out/city_tb.sv" engine-source/web_pipeline.sv "$u/graphics_accelerator/graphics_accelerator_beta.sv" "$u/triangle_setup/triangle_setup_beta.sv" "$u/rasterizer/rasterizer.sv" "$u/interpolation/fragment_interpolator.sv" "$u/depth/depth_test.sv"
(
 cd "$out"
 "${VVP:-vvp}" "${runtime_flags[@]}" city.vvp | grep -E '^[01] ' > icarus.txt
 cmp wasm.txt icarus.txt
 printf 'Icarus and browser WASM match over %s city cycles, including handshakes, depth passes, and pixel RGBA/Z/primitive ID.\n' "$(wc -l < icarus.txt)"
)
