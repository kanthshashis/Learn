"""The site and the Java server together, with a stand-in for each supplier. Build the server first."""
import http.server
import json
import os
import shutil
import socket
import subprocess
import threading
import time
import urllib.request

import pytest
from conftest import ROOT

JAR = ROOT / "server/target/learn-server.jar"


class Supplier(http.server.BaseHTTPRequestHandler):
    """Answers in the format of the address that was asked."""

    paths = []

    def do_POST(self):
        self.rfile.read(int(self.headers["Content-Length"]))
        Supplier.paths.append(self.path)
        if "generateContent" in self.path:
            body = {"candidates": [{"content": {"parts": [{"text": "Hello from Gemini"}]}, "finishReason": "STOP"}]}
        else:
            body = {"choices": [{"message": {"content": "Hello from OpenAI"}}]}
        data = json.dumps(body).encode()
        self.send_response(200)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass


@pytest.mark.skipif(not JAR.exists() or not shutil.which("java"), reason="build the server first: mvn -f server package")
@pytest.mark.parametrize("name, key, words", [("openai", "OPENAI_API_KEY", "Hello from OpenAI"), ("gemini", "GEMINI_API_KEY", "Hello from Gemini")])
def test_through_the_server(visit, name, key, words):
    supplier = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Supplier)
    threading.Thread(target=supplier.serve_forever, daemon=True).start()
    with socket.socket() as free:
        free.bind(("127.0.0.1", 0))
        port = free.getsockname()[1]
    env = {**os.environ, "SERVER_PORT": str(port), "LLM_PROVIDER": name, "LLM_MODEL": "test-model", f"{name.upper()}_BASE_URL": f"http://127.0.0.1:{supplier.server_port}", key: "k"}
    server = subprocess.Popen(["java", "-jar", str(JAR), "none"], cwd=ROOT, env=env)
    try:
        url = f"http://127.0.0.1:{port}/"
        for _ in range(50):
            try:
                urllib.request.urlopen(url + "api/health")
                break
            except OSError:
                time.sleep(0.2)
        s = visit(ai=False, url=url + "#home")
        s.page.wait_for_selector("#askb", state="visible")
        s.page.click("#askb")
        s.page.fill("#co-in", "Hi")
        s.page.click("#co-go")
        s.page.wait_for_selector(f"text={words}")
        s.role("admin")
        s.go("models")
        assert f"{name}, test-model" in s.page.inner_text("main")
    finally:
        server.terminate()
        server.wait()
        supplier.shutdown()
