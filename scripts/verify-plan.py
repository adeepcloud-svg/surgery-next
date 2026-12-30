"""Run with a local Pages build served at BASE_URL and Python Playwright installed."""
import os
from playwright.sync_api import sync_playwright

base = os.getenv("BASE_URL", "http://localhost:4173/surgery-next/").rstrip("/") + "/"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    for width in (390, 1440):
        page = browser.new_page(viewport={"width": width, "height": 860})
        errors = []
        page.on("pageerror", lambda ex: errors.append(str(ex)))
        page.set_default_timeout(6000)
        page.goto(base + "regions/")
        rows = page.locator(".gap-row")
        assert rows.count() == 72
        for index, count in [(1, 39), (2, 14), (0, 72)]:
            page.locator("#gap button").nth(index).click()
            assert rows.count() == count
        page.locator("#gap input").fill("수원")
        assert rows.count() == 1 and "179곳" in rows.inner_text()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        rows.get_by_text("준비표 만들기", exact=False).click()
        fields = page.locator(".prep select")
        fields.first.select_option(index=1)
        page.locator("input[type=date]").fill("2027-01-31")
        assert fields.nth(1).input_value()
        assert fields.last.locator("option").count() == 180
        fields.last.select_option(index=1)
        page.locator("input[type=checkbox]").first.check()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        with page.expect_download() as file:
            page.get_by_text("퇴원일 일정 저장", exact=False).click()
        text = file.value.path().read_text().replace("\n ", "")
        assert "DTSTART;VALUE=DATE:20270131" in text and "DTEND;VALUE=DATE:20270201" in text
        assert "[확인]" in text and "[미확인]" in text
        page.emulate_media(media="print")
        assert page.locator(".print-sheet").is_visible()
        assert "[확인]" in page.locator(".print-sheet").inner_text()
        page.emulate_media(media="screen")
        fields.last.select_option(index=2)
        assert not page.locator("input[type=checkbox]").first.is_checked()
        assert not errors, errors
        print(width, "PASS")
        page.close()
    browser.close()
