#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
UPSTREAM="${UPSTREAM:-../../..}"
BUILD="${BUILD:-$PWD/.build}"
mkdir -p "$BUILD" "${OUT_DIR:-$PWD/../dist}"
OUT_DIR="$(realpath "${OUT_DIR:-$PWD/../dist}")"
UPSTREAM="$(realpath "$UPSTREAM")"
: "${VERILATOR:=verilator}"
: "${EMXX:=em++}"
if [[ -z ${VERILATOR_ROOT:-} ]]; then
    VERILATOR_ROOT="$("$VERILATOR" -V | awk '$1=="VERILATOR_ROOT" && $2=="=" && $3 != "" {r=$3} END {print r}')"
fi
export VERILATOR_ROOT
"$VERILATOR" --cc --Mdir "$BUILD" --top-module web_pipeline -Wno-fatal \
    "$PWD/web_pipeline.sv" \
    "$UPSTREAM/rtl/graphics_accelerator/graphics_accelerator_beta.sv" \
    "$UPSTREAM/rtl/triangle_setup/triangle_setup_beta.sv" \
    "$UPSTREAM/rtl/rasterizer/rasterizer.sv" \
    "$UPSTREAM/rtl/interpolation/fragment_interpolator.sv" \
    "$UPSTREAM/rtl/depth/depth_test.sv"
inc="$VERILATOR_ROOT/include"
cores=("$BUILD"/Vweb_pipeline*.cpp)
"$EMXX" -std=c++20 -O2 -DNDEBUG -DVL_IGNORE_UNKNOWN_ARCH -I"$inc" -I"$inc/vltstd" -I"$BUILD" \
    "$PWD/bridge.cpp" "${cores[@]}" "$inc/verilated.cpp" "$inc/verilated_threads.cpp" \
    -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=web,node -sFILESYSTEM=0 \
    -sEXPORTED_RUNTIME_METHODS=HEAPU32 -sALLOW_MEMORY_GROWTH=1 -sSINGLE_FILE=0 -o "$OUT_DIR/rtl-core.mjs"
cp "$PWD/engine.mjs" "$OUT_DIR/engine.mjs"
echo "Engine files: $OUT_DIR"
