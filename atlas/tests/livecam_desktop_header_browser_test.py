import os
import unittest

from playwright.sync_api import sync_playwright

BASE = os.environ.get('ATLAS_TEST_URL', 'http://127.0.0.1:4173')


class LivecamDesktopHeaderTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch(executable_path='/usr/bin/chromium', headless=True, args=['--no-sandbox'])

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()

    def page(self, width, path='/map/all/'):
        context = self.browser.new_context(viewport={'width': width, 'height': 900})
        self.addCleanup(context.close)
        page = context.new_page()
        page.goto(BASE + path, wait_until='domcontentloaded')
        page.locator('.site-header').wait_for()
        return page

    def test_livecam_desktop_hides_site_navigation_and_keeps_map_controls(self):
        for width in (1024, 1365, 1600):
            with self.subTest(width=width):
                page = self.page(width)
                page.locator('.ma-map-stage').wait_for(timeout=20000)
                self.assertFalse(page.locator('nav[aria-label="主要導覽"]').is_visible())
                self.assertLessEqual(page.locator('.site-header').bounding_box()['height'], 60)
                box = page.locator('.ma-map-stage').bounding_box()
                self.assertGreaterEqual(box['y'] + box['height'], 890)
                self.assertTrue(page.get_by_role('button', name='找鏡頭：搜尋地點、大字清單及官方入口').is_visible())
                fullscreen = page.get_by_role('button', name='全螢幕', exact=True)
                self.assertTrue(fullscreen.is_visible())
                page.locator('html').evaluate("el => el.setAttribute('data-reading-size', 'xl')")
                self.assertFalse(page.locator('nav[aria-label="主要導覽"]').is_visible())
                self.assertLessEqual(page.locator('.site-header').bounding_box()['height'], 60)
                fullscreen.click()
                self.assertTrue(page.locator('.ma-map-stage').evaluate("el => el.classList.contains('is-fullscreen')"))
                page.get_by_role('button', name='退出全螢幕').click()
                self.assertFalse(page.locator('.ma-map-stage').evaluate("el => el.classList.contains('is-fullscreen')"))
                self.assertTrue(page.locator('.site-history-back-button').is_visible())

    def test_all_compact_header_page_families_hide_desktop_navigation(self):
        for path in ('/places/22/', '/places/01/', '/prefecture-map/', '/history/', '/mountains/', '/onsen/', '/castles/'):
            with self.subTest(path=path):
                page = self.page(1365, path)
                self.assertFalse(page.locator('nav[aria-label="主要導覽"]').is_visible())
                self.assertLessEqual(page.locator('.site-header').bounding_box()['height'], 60)
                self.assertTrue(page.locator('.site-history-back-button').is_visible())
                page.locator('#main h1, #main h2').first.wait_for(state='visible', timeout=20000)
                if path.startswith('/places/'):
                    page.get_by_text('看位置', exact=True).wait_for(state='visible', timeout=20000)
                page.locator('html').evaluate("el => el.setAttribute('data-reading-size', 'xl')")
                self.assertFalse(page.locator('nav[aria-label="主要導覽"]').is_visible())
                self.assertLessEqual(page.locator('.site-header').bounding_box()['height'], 60)
                if path.startswith('/places/'):
                    self.assertTrue(page.get_by_text('看位置', exact=True).is_visible())

    def test_mobile_and_home_style_menus_are_unchanged(self):
        mobile = self.page(390)
        mobile.get_by_role('button', name='選單').click()
        self.assertTrue(mobile.get_by_role('link', name='世界遺產地圖').is_visible())
        mobile_place = self.page(390, '/places/22/')
        mobile_place.get_by_role('button', name='選單').click()
        self.assertTrue(mobile_place.get_by_role('link', name='世界遺產地圖').is_visible())
        for path in ('/', '/heritage/', '/mascots/', '/phrasebook/'):
            with self.subTest(path=path):
                page = self.page(1365, path)
                self.assertFalse(page.locator('nav[aria-label="主要導覽"]').is_visible())
                page.get_by_role('button', name='選單').click()
        self.assertTrue(page.get_by_role('link', name='世界遺產地圖', exact=True).is_visible())


if __name__ == '__main__':
    unittest.main()
