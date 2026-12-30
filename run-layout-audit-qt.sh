#!/bin/bash
# Fallback specific to Linux with Slicer 5.12.4 / QtWebEngine. Optional QA only.
set -e
QA_DIR="$(cd "$(dirname "$0")" && pwd)"
export LAYOUT_PROJECT="${LAYOUT_PROJECT:-$(dirname "$QA_DIR")}"
export LAYOUT_JS="${LAYOUT_JS:-$QA_DIR/layout-audit-qt.js}"
export LAYOUT_OUTPUT="${LAYOUT_OUTPUT:-/tmp/monkey-resultado-layout-qt.json}"
export QT_QPA_PLATFORM_PLUGIN_PATH="${QT_QPA_PLATFORM_PLUGIN_PATH:-/usr/lib/x86_64-linux-gnu/qt5/plugins/platforms}"
export QT_QPA_PLATFORM=offscreen QTWEBENGINE_DISABLE_SANDBOX=1
export QTWEBENGINE_CHROMIUM_FLAGS="--disable-gpu --no-sandbox --disable-dev-shm-usage --disable-gpu-compositing --disable-software-rasterizer --headless"
export QT_OPENGL=software LIBGL_ALWAYS_SOFTWARE=1
timeout 60s "${SLICER_BIN:-/opt/slicer/5.12.4/Slicer}" --no-splash --no-main-window --no-slicer-version-check --no-modules --python-script "$QA_DIR/layout-audit-qt.py"
printf '\nResultado: %s\n' "$LAYOUT_OUTPUT"
