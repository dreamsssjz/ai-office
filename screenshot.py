from playwright.sync_api import sync_playwright
import time

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={'width': 1400, 'height': 900})
    page.goto('http://localhost:5173')
    time.sleep(5)  # 等待 React 渲染
    page.screenshot(path='/Users/box/.openclaw/workspace/ai-office-playwright.png')
    browser.close()
    print('Screenshot saved')
