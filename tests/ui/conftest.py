"""Shared set-up: a small file server for web/, a browser, and a stand-in for the AI model.

Run from the repository root:  pytest tests/ui
The tests need no network, no API key and no model.
"""
import functools
import glob
import http.server
import pathlib
import threading

import pytest
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
MODEL = (pathlib.Path(__file__).parent / "fake_model.js").read_text(encoding="utf-8")
SIZES = {"desktop": (1440, 900), "phone": (390, 844)}


class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}

    def log_message(self, *args):
        pass


@pytest.fixture(scope="session")
def site():
    handler = functools.partial(Quiet, directory=str(ROOT / "web"))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{server.server_port}/#home"
    server.shutdown()


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        # Playwright's own browser, or one that is already on the machine
        found = glob.glob("/opt/pw-browsers/chromium-*/*/chrome")
        b = p.chromium.launch(executable_path=found[0] if found else None)
        b.with_3d = lambda: p.chromium.launch(executable_path=found[0] if found else None, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        yield b
        b.close()


class Site:
    """A person at a browser. Every visit checks for page errors, script injection and sideways scroll."""

    def __init__(self, browser, size, ai):
        width, height = SIZES[size]
        self.context = browser.new_context(viewport={"width": width, "height": height}, reduced_motion="reduce")
        if ai:
            self.context.add_init_script(MODEL)
        self.page = self.context.new_page()
        self.page.set_default_timeout(6000)
        self.problems = []
        self.page.on("pageerror", lambda e: self.problems.append(f"page error: {e}"))
        self.page.on("dialog", lambda d: (self.problems.append("a script ran from content"), d.dismiss()))
        self.page.route("**/*", lambda r: r.continue_() if "//127.0.0.1" in r.request.url else r.abort())
        self.width = width

    def open(self, url):
        self.page.goto(url)
        self.page.wait_for_selector("main h1, main h2")

    def go(self, place):
        self.page.evaluate("p => { location.hash = p }", place)
        self.page.wait_for_timeout(120)
        self.page.wait_for_function("!document.querySelector('main [role=status]')?.textContent.startsWith('Opening')")
        text = self.page.inner_text("main")
        wide = self.page.evaluate("document.documentElement.scrollWidth")
        if wide > self.width:
            self.problems.append(f"{place} scrolls sideways: {wide}")
        if "undefined" in text or "did not load" in text:
            self.problems.append(f"{place} is broken")
        return text

    def role(self, name):
        self.page.select_option("#rsel", name)
        self.page.wait_for_timeout(150)

    def title(self):
        return self.page.inner_text("main h1")


@pytest.fixture
def visit(browser, site):
    opened = []

    def start(size="desktop", ai=True, url=None):
        s = Site(browser, size, ai)
        opened.append(s)
        s.open(url or site)
        return s

    yield start
    for s in opened:
        s.context.close()
        assert not s.problems, s.problems
