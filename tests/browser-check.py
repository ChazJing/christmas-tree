from playwright.sync_api import sync_playwright
from pathlib import Path
import time
out=Path('test-results');out.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
    for label,size,mobile in [('desktop',{'width':1366,'height':768},False),('mobile',{'width':390,'height':844},True)]:
        context=browser.new_context(viewport=size,device_scale_factor=1,is_mobile=mobile,has_touch=mobile)
        page=context.new_page()
        errors=[]
        page.on('pageerror',lambda error: errors.append(str(error)))
        page.on('console',lambda m: print('CONSOLE',label,m.type,m.text[:300],flush=True) if m.type=='error' else None)
        page.on('response',lambda r: print('HTTP',label,r.status,r.url,flush=True) if r.status>=400 else None)
        page.goto('http://localhost:8080/christmas-tree/',wait_until='domcontentloaded',timeout=60000)
        try:
            page.wait_for_selector('xmas-tree[data-ready]',timeout=60000)
        except Exception:
            print('READY FAIL',label,page.locator('xmas-tree').evaluate('(e)=>({...e.dataset})'),errors,flush=True)
            page.screenshot(path=str(out/(label+'-fail.png')))
            raise
        print('READY',label,page.locator('xmas-tree').evaluate('(e)=>({...e.dataset})'),flush=True)
        if page.locator('xmas-tree[data-opening]').count(): page.mouse.click(120,100)
        page.wait_for_timeout(3600)
        assert page.locator('xmas-tree').get_attribute('data-theme') == 'galaxy'
        assert page.locator('.signature-71').inner_text() == '71'
        assert page.locator('.celebration-canvas').count() == 1
        if not mobile:
            page.mouse.move(820,400)
            page.mouse.move(1180,500,steps=10)
            page.mouse.click(1180,500)
            page.wait_for_timeout(100)
        page.screenshot(path=str(out/(label+'.png')),timeout=45000)
        print('ELEMENTS',page.locator('.intro').bounding_box(),page.locator('.signature-71').bounding_box(),page.locator('.dock').bounding_box(),flush=True)
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        page.locator('[data-action="mode"]').click(timeout=25000)
        page.wait_for_timeout(1800)
        assert page.locator('xmas-tree').get_attribute('data-mode') == 'galaxy'
        print('SCATTER OK',flush=True)
        page.screenshot(path=str(out/(label+'-scattered.png')),timeout=45000)
        page.locator('[data-action="mode"]').click(timeout=25000)
        page.wait_for_timeout(1300)
        page.locator('[data-more]').click()
        page.locator('[data-theme-open]').click()
        page.locator('[data-theme-pick="frost"]').click()
        page.wait_for_timeout(700)
        assert page.locator('xmas-tree').get_attribute('data-theme') == 'frost'
        print('THEME OK',flush=True)
        page.locator('[data-theme-done]').click()
        assert not errors, errors
        print('PASS',label,flush=True)
        context.close()
    browser.close()
