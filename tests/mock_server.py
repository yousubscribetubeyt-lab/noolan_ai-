#!/usr/bin/env python3
"""
mock_server.py — a tiny OpenAI-compatible server that plays a scripted solve.
Lets you verify the whole agent loop (tools, evidence gate, termination)
WITHOUT downloading a 16 GB model.

    python3 tests/mock_server.py --port 8099
    LLM_BASE=http://127.0.0.1:8099/v1 LLM_MODEL=mock python3 agent/agent.py --task "x"
"""
import argparse, json, sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

FLAG = "picoCTF{d3m0_b64_1s_n0t_3ncrypt10n}"

SCRIPT = [
    ("list_dir", {"path": "."}),
    ("bash", {"command": "ls -la; echo '---'; cat README.txt 2>/dev/null"}),
    ("python", {"code":
        "import base64,pathlib,glob\n"
        "for f in sorted(glob.glob('*.b64')):\n"
        "    print(f, base64.b64decode(pathlib.Path(f).read_text()).decode('utf-8','replace'))"}),
    ("submit_flag", {"flag": FLAG}),
]


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _json(self, obj, code=200):
        b = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        if self.path.endswith("/models"):
            self._json({"data": [{"id": "mock", "object": "model"}]})
        else:
            self._json({"status": "ok"})

    def do_POST(self):
        n = int(self.headers.get("Content-Length", 0))
        req = json.loads(self.rfile.read(n) or b"{}")
        msgs = req.get("messages", [])
        turns = sum(1 for m in msgs if m.get("role") == "assistant")

        if turns < len(SCRIPT):
            name, args = SCRIPT[turns]
            msg = {"role": "assistant", "content": "",
                   "tool_calls": [{"id": f"call_{turns}", "type": "function",
                                   "function": {"name": name,
                                                "arguments": json.dumps(args)}}]}
            self._json({"id": "m", "object": "chat.completion",
                        "choices": [{"index": 0, "message": msg,
                                     "finish_reason": "tool_calls"}]})
        else:
            msg = {"role": "assistant",
                   "content": f"ANSWER: {FLAG}\nSTEPS: 1) list 2) read 3) decode\n"
                              f"VERIFY: cat work/flag.txt"}
            self._json({"id": "m", "object": "chat.completion",
                        "choices": [{"index": 0, "message": msg,
                                     "finish_reason": "stop"}]})


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8099)
    a = ap.parse_args()
    srv = ThreadingHTTPServer(("127.0.0.1", a.port), H)
    print(f"mock server on http://127.0.0.1:{a.port}/v1", file=sys.stderr)
    srv.serve_forever()
