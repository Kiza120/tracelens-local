import os
from pathlib import Path
import tempfile, json
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parent
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
    for size in [{"width":1440,"height":1080},{"width":390,"height":844}]:
        page=browser.new_page(viewport=size,accept_downloads=True)
        errors=[];network=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.on("request",lambda r:network.append(r.url) if r.url.startswith(("http:","https:")) else None)
        page.goto((ROOT/"index.html").as_uri())
        page.get_by_role("button",name="Load synthetic demo").click()
        expect(page.locator("#status")).to_contain_text("5 review finding")
        assert page.locator("#rows tr").count()==5
        with page.expect_download() as downloading: page.locator("#export").click()
        report=json.loads(Path(downloading.value.path()).read_text())
        assert report["candidate"]["p95Ms"]==1900
        assert report["baseline"]["inputTokens"]==1550
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if size["width"]==1440: page.screenshot(path=str(ROOT/"dashboard.png"),full_page=True)
        page.locator("#clear").click()
        assert page.locator("#results").is_hidden()
        page.locator("#before").set_input_files(str(ROOT/"baseline.json"))
        page.locator("#after").set_input_files(str(ROOT/"candidate.json"))
        page.locator("#run").click()
        expect(page.locator("#status")).to_contain_text("5 review finding")
        with tempfile.TemporaryDirectory() as d:
            bad=Path(d)/"bad.json";bad.write_text("{")
            page.locator("#after").set_input_files(str(bad))
            page.locator("#run").click()
            expect(page.locator("#status")).to_contain_text("Invalid JSON")
            assert page.locator("#results").is_hidden()
            assert page.locator("#export").is_disabled()
        assert errors==[],errors
        assert network==[],network
        print("PASS:",size,"demo, import, export, clear, malformed file, zero HTTP requests, no horizontal overflow")
        page.close()
    browser.close()
