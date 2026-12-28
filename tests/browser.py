import http.server as h
import json
import os
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

mode = "ok"


class Handler(h.SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory="dist")

    def log_message(self, *a):
        pass

    def do_GET(self):
        if self.path.startswith("/api/nfz?"):
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(
                json.dumps(
                    {
                        "names": ["Test NFZ"],
                        "total": 1,
                        "rows": [
                            {
                                "benefit": "Test NFZ",
                                "wait": "5 dni",
                                "asOf": "2026-01-01",
                            }
                        ],
                    }
                ).encode()
            )
        elif self.path == "/version.json" and mode != "ok":
            self.send_error(503)
        elif self.path == "/clinics.json" and mode != "ok":
            if mode == "503":
                return self.send_error(503)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            if mode == "broken":
                self.wfile.write(b"{")
            else:
                data = json.loads(Path("dist/clinics.json").read_text(encoding="utf8"))
                data["items"] = (
                    data["items"][:1] if mode == "partial" else data["items"]
                )
                if mode == "hours":
                    data["items"][0]["hours"] = 123
                self.wfile.write(json.dumps(data).encode())
        else:
            super().do_GET()


srv = h.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_port}/"

with sync_playwright() as pw:
    b = pw.chromium.launch(
        channel=os.environ.get("PP_BROWSER", "chrome"), headless=True
    )
    c = b.new_context(
        reduced_motion="reduce",
        viewport={"width": 360, "height": 800},
        permissions=["geolocation"],
        geolocation={"latitude": 52.23, "longitude": 21.01},
    )
    errors = []

    def start():
        p = c.new_page()
        p.set_default_timeout(12000)
        p.on("pageerror", lambda e: (errors.append(str(e)), print("ERROR", e)))
        p.goto(url, wait_until="domcontentloaded")
        p.wait_for_selector(".favorite")
        p.wait_for_function(
            "document.querySelector('#offline-info').textContent.includes('zapisany')"
        )
        return p

    c.route("https://tile.openstreetmap.org/**", lambda route: route.abort())
    p = start()

    def width():
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        print(
            "width",
            p.evaluate("document.documentElement.scrollWidth"),
            p.evaluate(
                'Array.from(document.querySelectorAll("body *")).filter(e=>e.getBoundingClientRect().right>innerWidth+2&&e.getBoundingClientRect().width>0).slice(0,7).map(e=>e.tagName+"."+e.className)'
            ),
        )

    def click(sel):
        p.locator(sel).first.click()

    def state():
        print(p.inner_text("#status"))

    width()
    state()
    click("#senior")
    click("#theme")
    width()
    click("#senior")
    click("#theme")
    q = start()
    click(".favorite")
    q.locator(".favorite").nth(1).click()
    p.wait_for_function("document.querySelector('#saved-count').textContent==='2'")
    q.close()
    p.bring_to_front()
    click("#saved-tab")
    click(".more button:last-child")
    p.fill("#content input", "Rodzina")
    click("#content button")
    p.select_option("#group", label="Rodzina")
    state()
    with p.expect_download() as info:
        click("#export")
    data = json.loads(info.value.path().read_text(encoding="utf8"))
    assert len(data["ids"]) == 2 and "Rodzina" in data["groups"].values()
    click(".favorite")
    p.set_input_files("#upload", info.value.path())
    p.wait_for_function("document.querySelector('#saved-count').textContent==='2'")
    click("#all-tab")
    click("#locate")
    p.wait_for_selector(".km")
    p.select_option("#radius", "5")
    state()
    click("[data-action=compare]")
    p.locator("[data-action=compare]").nth(1).click()
    click("#compare")
    assert p.locator("td").count() == 16
    click("#dismiss")
    click("#map-mode")
    p.wait_for_selector(".cluster,.map-dot")
    width()
    click("#list-mode")
    click("#locate")
    p.select_option("#spec", label="Kardiolog")
    state()
    click("#clear")
    p.fill("#city", "Grójec")
    click(".search-button")
    state()
    click("#nfz-mode")
    p.fill("#benefit", "kardiolog")
    p.select_option("#province", "07")
    click("#suggest")
    p.wait_for_selector("#nfz-results button", timeout=16000)
    click("#nfz .primary")
    p.wait_for_selector("#nfz-results article", timeout=16000)
    print("NFZ", p.inner_text("#nfz-state"))
    width()
    assert "5 dni" in p.inner_text("#nfz-results")
    click("#osm-mode")
    p.evaluate("()=>{navigator.clipboard.writeText=async()=>{throw Error()}}")
    click("[data-action=copy]")
    assert "Kopiuj" in p.inner_text("#dialog-title")
    click("#dismiss")
    p.get_by_text("Zgłoś błąd", exact=True).first.click()
    assert "openstreetmap.org/note/new" in p.locator("#content a").first.get_attribute(
        "href"
    )
    click("#dismiss")
    click("#clear")
    click("#next")
    assert "Strona 2 " in p.inner_text("#page-status")

    for mode in ["503", "broken", "partial", "hours"]:
        p.reload(wait_until="domcontentloaded")
        p.wait_for_selector(".favorite")
        assert "zapisanej kopii" in p.inner_text("#data-date"), mode
        assert p.inner_text("#total") == format(
            len(
                json.loads(Path("dist/clinics.json").read_text(encoding="utf8"))[
                    "items"
                ]
            ),
            ",",
        ).replace(",", "\xa0")
        print(mode, "OK")
    c.set_offline(True)
    p.reload()
    p.wait_for_selector(".favorite")
    state()
    print("offline", p.inner_text("#data-date"))
    assert "zapisanej kopii" in p.inner_text("#data-date")
    assert p.inner_text("#saved-count") == "2"
    assert not errors, errors
    print("Browser checks passed")
    b.close()
srv.shutdown()
