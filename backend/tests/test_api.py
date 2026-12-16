"""Backend API tests. No model and no GPU required.

Run with:  PYTHONPATH=backend .venv/bin/python -m unittest discover -s backend/tests
"""
from __future__ import annotations

import io
import json
import os
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

# Point the backend at a mock OpenAI-compatible server BEFORE importing it.
_mock = ThreadingHTTPServer(("127.0.0.1", 0), BaseHTTPRequestHandler)
_mock_port = _mock.server_address[1]
os.environ["LLM_BASE"] = f"http://127.0.0.1:{_mock_port}/v1"
os.environ["LLM_MODEL"] = "mock"


class _MockHandler(BaseHTTPRequestHandler):
    def log_message(self, *args):  # silence
        pass

    def _json(self, payload: dict) -> None:
        body = json.dumps(payload).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self._json({"data": [{"id": "mock", "object": "model"}]})

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        request = json.loads(self.rfile.read(length) or b"{}")
        if request.get("stream"):
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            for piece in ("Hello ", "from mock"):
                chunk = {"choices": [{"delta": {"content": piece}}]}
                self.wfile.write(f"data: {json.dumps(chunk)}\n\n".encode())
                self.wfile.flush()
            self.wfile.write(b"data: [DONE]\n\n")
        else:
            self._json({
                "choices": [{
                    "message": {"role": "assistant", "content": "Hello from mock"},
                }]
            })


_mock.RequestHandlerClass = _MockHandler
threading.Thread(target=_mock.serve_forever, daemon=True).start()

from fastapi.testclient import TestClient  # noqa: E402

from noolan_server.main import app  # noqa: E402
from noolan_server.sandbox import (  # noqa: E402
    ToolContext,
    execute_tool,
    parse_text_tool_call,
)


class ApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_health(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["status"], "ok")
        self.assertTrue(body["model_reachable"])

    def test_chat_stream(self):
        response = self.client.post(
            "/api/chat/stream",
            json={"messages": [{"role": "user", "content": "hi"}]},
        )
        self.assertEqual(response.status_code, 200)
        text = response.text
        self.assertIn('"text": "Hello "', text)
        self.assertIn('"text": "from mock"', text)
        self.assertIn('"done": true', text)

    def test_code_assist(self):
        response = self.client.post(
            "/api/code/assist",
            json={"filename": "a.py", "code": "print(1)", "prompt": "say hi"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["updatedCode"], "Hello from mock")

    def test_decode(self):
        cases = {
            "base64": ("cGljb0NURntkZW1vfQ==", "picoCTF{demo}"),
            "hex": ("7069636f4354467b64656d6f7d", "picoCTF{demo}"),
            "rot13": ("cvpbPGS{qrzb}", "picoCTF{demo}"),
            "url": ("picoCTF%7Bdemo%7D", "picoCTF{demo}"),
        }
        for encoding, (text, expected) in cases.items():
            with self.subTest(encoding=encoding):
                response = self.client.post(
                    "/decode", json={"text": text, "encoding": encoding}
                )
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["decoded"], expected)
        bad = self.client.post("/decode", json={"text": "zz", "encoding": "hex"})
        self.assertEqual(bad.status_code, 400)

    def test_terminal(self):
        response = self.client.post(
            "/api/terminal", json={"command": "echo noolan", "cwd": "."}
        )
        body = response.json()
        self.assertEqual(body["exit"], 0)
        self.assertIn("noolan", body["output"])

        cd = self.client.post("/api/terminal", json={"command": "cd demo", "cwd": "."})
        self.assertEqual(cd.json()["cwd"], "demo")

        escape = self.client.post(
            "/api/terminal", json={"command": "cd ../../etc", "cwd": "."}
        )
        self.assertEqual(escape.json()["exit"], 1)
        self.assertIn("sandbox", escape.json()["error"])

    def test_upload(self):
        payload = b"visit http://evil.example.com from 10.0.0.5"
        response = self.client.post(
            "/upload",
            files={"file": ("sample.txt", io.BytesIO(payload), "text/plain")},
        )
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["analysis"]["size_bytes"], len(payload))
        self.assertIn("http://evil.example.com", body["iocs"]["urls"])
        self.assertIn("10.0.0.5", body["iocs"]["ipv4"])

    def test_pcap_rejects_garbage(self):
        response = self.client.post(
            "/pcap",
            files={"file": ("x.pcap", io.BytesIO(b"not a pcap"), "application/octet-stream")},
        )
        self.assertEqual(response.status_code, 400)

    def test_evidence_gate(self):
        ctx = ToolContext(evidence="nothing useful")
        code, _ = execute_tool("submit_flag", {"flag": "picoCTF{guessed}"}, ctx)
        self.assertEqual(code, 1)
        ctx.evidence += " picoCTF{real}"
        code, _ = execute_tool("submit_flag", {"flag": "picoCTF{real}"}, ctx)
        self.assertEqual(code, 0)
        self.assertEqual(ctx.flag, "picoCTF{real}")

    def test_agent_text_command_fallback(self):
        bash_call = parse_text_tool_call(
            "STEP 1\nHYPOTHESIS: inspect files\nCOMMAND:\n```bash\necho noolan\n```"
        )
        self.assertIsNotNone(bash_call)
        self.assertEqual(bash_call["function"]["name"], "bash")
        self.assertEqual(json.loads(bash_call["function"]["arguments"])["command"], "echo noolan")


if __name__ == "__main__":
    unittest.main(verbosity=2)
