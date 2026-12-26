#!/bin/zsh
set -eu
scratch=$(mktemp -d tests/arch/projection.XXXX)
trap 'rm -r "$scratch"' EXIT
pdf='https://energy.xmu.edu.cn/virtual_attach_file.vsb?afc=ILmn5fMz7ZUmvZMCNU4MRUsLRTfUNCQZnRGYnRQ7U4-anmL0gihFp2hmCIa0oSyYn1yZM1hkozM2nlUPMRnVUlU4L8UZoRAfL4LPoRliMlrFLmGDLzfVLRWFM49aU8-8gjfNQmOeQzA1L2lsMzlxoRLiok88CtlbgIWtoz7xozUiLDLsCtLZQt-ZgjfNQmOepjTZ_ShXptQ0g47aLz-0LzLiokbw62q8c&e=.pdf&nid=1358&oid=1793272174&tid=1012'
curl -fsSL --retry 1 --max-time 50 "$pdf" -o "$scratch/c.pdf"
file "$scratch/c.pdf"
pdftotext -layout "$scratch/c.pdf" - | .venv/bin/python -c 'import sys
for i,page in enumerate(sys.stdin.read().split("\f")):
 if any(e in page for e in ["附图三","剖面示意图","剖面图","附图二"]):
  print(i+1, [s for s in page.splitlines() if "剖面" in s or "附图" in s][-1][:75])'
if [[ "${1:-}" != "" ]]; then
 pdftoppm -f 46 -l 46 -scale-to 2500 -png -singlefile "$scratch/c.pdf" refs/arch/masterplan-2014
 pdftoppm -f "$1" -l "$1" -scale-to 2200 -png -singlefile "$scratch/c.pdf" refs/arch/hemu-elevation
fi
