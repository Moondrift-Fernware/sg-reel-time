#!/bin/sh
# Rebuilds all the art: CDCAD parts, then the Blender renders. Usage: BLENDER=/path/to/blender ./render.sh
set -e
cd "$(dirname "$0")"
for f in toys tackle; do cdcad build ../cad/$f.json --out-dir ../work/parts --force > /dev/null; done
run() { "$BLENDER" -b --gpu-backend vulkan -P "$@" 2>&1 | grep -E 'rror|Traceback|FLOAT' || true; }
run scene.py -- phone
run scene.py -- wide
run scene.py -- float
run scene.py -- fishy
run fish.py
python export.py
