#!/bin/zsh
set -eu
tools/slot blender -b -t 3 --python-exit-code 1 -P "art/source/${1:-campus}.py" > "tests/arch/${1:-campus}.log" 2>&1
python3 tools/pack.py "${2:-Campus}" > "tests/arch/${1:-campus}-pack.log" 2>&1
tail -3 "tests/arch/${1:-campus}-pack.log"
