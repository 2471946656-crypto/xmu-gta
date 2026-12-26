#!/bin/zsh
cd "${0:A:h}" || exit 1
python3 - <<'PY'
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
import webbrowser
server=ThreadingHTTPServer(("127.0.0.1",5189),partial(SimpleHTTPRequestHandler,directory="dist"))
print("鹭岛新生 · 关闭终端或按 Control+C 停止")
webbrowser.open("http://127.0.0.1:5189/")
try: server.serve_forever()
except KeyboardInterrupt: pass
PY
