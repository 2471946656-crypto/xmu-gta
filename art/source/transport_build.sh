#!/bin/zsh
set -eu
cd "${0:A:h}/../.."
mkdir -p tests/transport
for variant in "$@"; do
  tools/slot blender -b -t 3 --python-exit-code 1 --python-expr "import sys,os,runpy;sys.path.insert(0,os.path.abspath('art/source'));runpy.run_path('art/source/transport_${variant:l}.py',run_name='__main__')" > "tests/transport/${variant}.log" 2>&1 || { tail -30 "tests/transport/${variant}.log"; exit 1; }
  python3 tools/pack.py "Transport${variant}" >> "tests/transport/${variant}.log" 2>&1 || { tail -30 "tests/transport/${variant}.log"; exit 1; }
  tail -1 "tests/transport/${variant}.log"
done
