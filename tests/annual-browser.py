"""Browser checks for the isolated annual edition. Requires Playwright Chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
port=os.environ.get("PORT","8082")
base=f"http://127.0.0.1:{port}"
password=os.environ["ADMIN_PASSWORD"]
Path("test-results").mkdir(exist_ok=True)
with sync_playwright() as p:
    launch={"headless":True,"args":["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"]}
    if os.getenv("CHROMIUM_PATH"):launch["executable_path"]=os.environ["CHROMIUM_PATH"]
    browser=p.chromium.launch(**launch)
    admin=browser.new_page()
    admin.goto(base+"/admin")
    admin.locator("#password").fill(password)
    admin.locator("#login-form button").click()
    admin.locator("#workspace").wait_for()
    admin.locator("#texts-tab").click()
    admin.locator("#new-text").fill("年度烟花测试")
    admin.locator("#text-form button").click()
    admin.locator("#text-list textarea").first.wait_for()
    admin.locator("#letter-tab").click()
    admin.locator("#new-text").fill("年度信笺测试\n这是一段记忆。")
    admin.locator("#text-form button").click()
    admin.locator("#text-list textarea").first.wait_for()
    admin.locator("#photos-tab").click()
    admin.locator("#photo-grid .card").first.wait_for()
    first=admin.locator("#photo-grid .card").first
    first.locator("textarea").fill("精选照片测试")
    first.locator("input[type=checkbox]").check()
    first.get_by_role("button",name="保存").click()
    admin.wait_for_function("document.getElementById('status').textContent === '已保存'")
    admin.screenshot(path="test-results/annual-admin.png")
    for label, viewport, mobile in [("desktop",{"width":1440,"height":900},False),("mobile",{"width":390,"height":844},True)]:
        context=browser.new_context(viewport=viewport,device_scale_factor=1,is_mobile=mobile,has_touch=mobile)
        page=context.new_page()
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(base,wait_until="domcontentloaded")
        page.locator("xmas-tree[data-ready]").wait_for(timeout=45000)
        page.mouse.click(10,200)
        page.wait_for_function("!document.querySelector('xmas-tree').hasAttribute('data-opening')",timeout=15000)
        page.wait_for_function("Number(document.querySelector('xmas-tree').dataset.annualCards)=== "+("6" if mobile else "8"),timeout=45000)
        page.wait_for_timeout(5000)
        assert page.evaluate("""async () => (await document.fonts.load('400 20px "LXGW WenKai Screen"','年度烟花测试')).length>0""")
        page.wait_for_function("annual.fire.labelCount>0",timeout=45000)
        page.wait_for_timeout(650)
        page.screenshot(path=f"test-results/annual-{label}.png")
        assert page.locator("h1").inner_text().find("年度记忆")>=0
        assert page.locator(".signature-71").inner_text()=="齐一"
        title_box=page.locator(".intro").bounding_box()
        signature_box=page.locator(".signature-71").bounding_box()
        dock_box=page.locator(".stage .dock").bounding_box()
        assert title_box["x"]<viewport["width"]*.12 and title_box["y"]<viewport["height"]*.12
        assert signature_box["x"]>viewport["width"]*.65
        assert signature_box["y"]>viewport["height"]*.60
        assert signature_box["y"]+signature_box["height"]<=dock_box["y"]+1,(signature_box,dock_box)
        assert page.evaluate("""() => {
            const w=document.querySelector('xmas-tree').clientWidth,h=document.querySelector('xmas-tree').clientHeight;
            const small=matchMedia('(max-width: 640px)').matches;
            const scale=Math.min(1,(small?480:960)/w,(small?850:650)/h);
            return annual.fire.canvas.width>Math.round(w*scale)&&annual.fire.canvas.height>Math.round(h*scale);
        }""")

        footer=page.locator(".annual-footer")
        icp=footer.get_by_role("link",name="粤ICP备2026065690号-2",exact=True)
        assert icp.is_visible()
        assert icp.get_attribute("href")=="https://beian.miit.gov.cn/"
        assert icp.get_attribute("target")=="_blank"
        assert footer.get_by_role("link",name="管理").get_attribute("href")=="/admin"
        # The footer is centered below the action controls on both viewports.
        footer_box=footer.bounding_box()
        icp_box=icp.bounding_box()
        assert abs(icp_box["x"]+icp_box["width"]/2-viewport["width"]/2)<3
        assert 0<=viewport["height"]-(footer_box["y"]+footer_box["height"])<=12
        for element in [".annual-nav",".stage .dock"]:
            box=page.locator(element).bounding_box()
            assert box["y"]+box["height"]<=footer_box["y"]+1,(element,box,footer_box)
        footer.get_by_role("button",name="致谢").click()
        page.locator("#annual-thanks[open]").wait_for()
        page.locator("#annual-thanks .annual-close").click()

        for action in ["upload","share","greeting","track","default-track","remove"]:
            assert page.locator(f"button[data-action='{action}']").count()==0
        page.locator("#annual-in").click(timeout=15000)
        page.wait_for_function("Number(document.querySelector('xmas-tree').dataset.annualCards)=== "+("12" if mobile else "16"),timeout=45000)
        page.locator("#annual-in").click(timeout=15000)
        page.wait_for_function("Number(document.querySelector('xmas-tree').dataset.annualCards)===18",timeout=45000)
        page.screenshot(path=f"test-results/annual-{label}-zoom.png")
        page.evaluate("""async()=>{const data=await (await fetch('/api/content')).json();annual.open({...data.photos[0],kind:'photo'})}""")
        page.locator("#annual-view[open] img").wait_for()
        page.wait_for_function("document.querySelector('#annual-view img')?.naturalWidth>0")
        page.locator("#annual-view .annual-close").click()
        page.evaluate("""async()=>{const data=await (await fetch('/api/content')).json();annual.open(data.texts.find(t=>t.kind==='letter'))}""")
        assert "年度信笺" in page.locator("#annual-detail").inner_text()
        page.locator("#annual-view .annual-close").click()
        page.locator('button[data-action="mode"]').click()
        assert page.locator("xmas-tree").get_attribute("data-mode")=="galaxy"
        assert not errors,errors
        context.close()
    browser.close()
