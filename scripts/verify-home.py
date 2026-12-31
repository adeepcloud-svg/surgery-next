"""Regression tests and README captures against the production Pages build."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv('BASE_URL', 'http://localhost:4173/surgery-next/').rstrip('/') + '/'
out = Path('docs/screenshots')
out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    errors = []
    for width, height in [(390,844),(1280,900)]:
        page = browser.new_page(viewport=dict(width=width,height=height))
        page.on('pageerror',lambda e:errors.append(str(e)))
        def capture(name, focus=None):
            if focus:
                focus.evaluate("(el)=>el.scrollIntoView({block:'start',behavior:'instant'})")
            page.evaluate('document.fonts.ready')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), name
            page.screenshot(path=out/(name+'.png'), animations='disabled')
        page.goto(base)
        expect(page.locator('.quick-plan h1')).to_be_visible()
        assert page.locator('.quick-plan select').first.bounding_box()['y'] < height
        capture('mobile-home' if width==390 else 'desktop-home')
        panel = page.locator('.quick-plan')
        fields = panel.locator('select')
        fields.first.select_option(label='무릎')
        fields.nth(1).select_option('gg-suwon')
        panel.locator('[type=date]').fill('2027-01-15')
        expect(panel.locator('.call-sheet')).to_be_visible()
        fields.last.select_option(index=1)
        panel.locator('[type=checkbox]').first.check()
        page.reload()
        expect(panel.locator('[type=checkbox]').first).to_be_checked()
        if width==390:
            capture('mobile-result',panel.locator('.call-sheet'))
        with page.expect_download() as result:
            panel.get_by_text('퇴원일 일정 저장',exact=False).click()
        assert '20270115' in result.value.path().read_text()
        page.evaluate('window.print=()=>{}')
        panel.get_by_text('준비표 인쇄').click()
        page.emulate_media(media='print')
        expect(page.locator('.print-sheet:visible')).to_have_count(1)
        expect(page.locator('.plan-print')).to_be_visible()
        page.emulate_media(media='screen')
        page.goto(base+'plan/')
        expect(panel.locator('[type=checkbox]').first).to_be_checked()
        panel.locator('[type=search]').fill('검색결과없음')
        expect(panel.locator('.plan-alert')).to_be_visible()
        if width==390:
            capture('empty',panel.locator('[type=search]'))
        panel.get_by_text('검색 초기화').click()
        expect(fields.last.locator('option')).to_have_count(180)
        panel.get_by_text('저장 내용 지우기').click()
        page.reload()
        expect(fields.first).to_have_value('')
        if width==1280:
            page.goto(base+'regions/')
            expect(page.locator('.gap-row')).to_have_count(72)
            capture('desktop-gap',page.locator('#gap'))
            page.goto(base+'evidence/')
            for kind in ('q','e'):
                assert page.locator(f'a[href^="https://www.genrank.com/ko-kr/{kind}/"]').count()>0
        page.close()
        print(width,'PASS')

    page=browser.new_page(viewport=dict(width=390,height=844))
    page.on('pageerror',lambda e:errors.append(str(e)))
    pending=[]
    page.route('**/api/genrank/status',lambda route:pending.append(route))
    page.goto(base+'facilities/',wait_until='domcontentloaded')
    panel=page.locator('.api-panel')
    expect(panel).to_contain_text('응답이 지연')
    capture('loading',panel)
    pending.pop().fulfill(status=429,json=dict(ok=False,code='RATE_LIMIT',message='요청 한도에 도달했습니다. 잠시 후 다시 시도하세요.'))
    expect(panel.locator('[role=alert]')).to_be_visible()
    capture('error',panel)
    panel.locator('button').click()
    expect(panel).to_contain_text('응답이 지연')
    pending.pop().fulfill(status=404,body='')
    expect(panel).to_contain_text('SNAPSHOT FALLBACK')
    assert not errors,errors
    print('slow, error, retry PASS')
    browser.close()
