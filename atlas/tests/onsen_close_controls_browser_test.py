import os
import unittest

from playwright.sync_api import sync_playwright


BASE_URL = os.environ.get("ONSEN_TEST_URL", "http://127.0.0.1:4173/onsen/")
CHROMIUM = "/usr/bin/chromium"


class OnsenCloseControlsBrowserTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch(
            executable_path=CHROMIUM,
            headless=True,
            args=["--no-sandbox"],
        )

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()

    def new_page(self, *, mobile=False):
        context = self.browser.new_context(
            viewport={"width": 390, "height": 844} if mobile else {"width": 1365, "height": 900},
            is_mobile=mobile,
            has_touch=mobile,
        )
        self.addCleanup(context.close)
        page = context.new_page()
        page.goto(BASE_URL, wait_until="networkidle")
        page.wait_for_selector(".mt-marker")
        return page

    def activate(self, locator, *, mobile=False):
        if mobile:
            locator.tap(timeout=5000)
        else:
            locator.click(timeout=5000)

    def test_desktop_leaflet_popup_and_detail_dialog_close(self):
        page = self.new_page()
        self.activate(page.locator(".mt-marker").first)
        popup_close = page.locator(".leaflet-popup-close-button")
        popup_close.wait_for(state="visible")
        popup_close.click()
        popup_close.wait_for(state="detached", timeout=3000)

        self.activate(page.locator(".on-select-area").first)
        detail_close = page.locator(".mt-dialog-close")
        detail_close.click()
        page.wait_for_function("document.querySelector('.on-detail-dialog').hidden")

    def test_all_footbath_popup_close_buttons(self):
        for mobile in (True, False):
            page = self.new_page(mobile=mobile)
            self.activate(page.locator('.on-tab[data-tab="baths"]'), mobile=mobile)
            page.locator('.on-map').scroll_into_view_if_needed()
            page.wait_for_timeout(500)
            markers = page.locator('.on-bath-map-marker')
            self.assertEqual(markers.count(), 17)
            for index in range(markers.count()):
                with self.subTest(mobile=mobile, marker=index + 1):
                    # Open via DOM since nearby pins can overlap; close with a real tap/click.
                    markers.nth(index).evaluate('(element) => element.click()')
                    close = page.locator('.leaflet-popup-close-button')
                    close.wait_for(state='visible')
                    page.wait_for_timeout(700)  # Leaflet finishes panning into view.
                    self.activate(close, mobile=mobile)
                    close.wait_for(state='detached', timeout=3000)

    def test_narrow_phone_footbath_popup_close(self):
        page = self.new_page(mobile=True)
        page.set_viewport_size({'width': 320, 'height': 844})
        page.locator('.on-tab[data-tab="baths"]').tap()
        page.locator('.on-map').scroll_into_view_if_needed()
        page.wait_for_timeout(500)
        page.locator('.on-bath-map-marker').first.evaluate('(element) => element.click()')
        close = page.locator('.leaflet-popup-close-button')
        close.wait_for(state='visible')
        page.wait_for_timeout(700)
        title_is_covered = close.evaluate('''button => {
            const buttonBox = button.getBoundingClientRect();
            const text = button.closest('.leaflet-popup').querySelector('strong').firstChild;
            const range = document.createRange();
            for (let i = 0; i < text.length; i++) {
                range.setStart(text, i); range.setEnd(text, i + 1);
                const box = range.getBoundingClientRect();
                if (box.right > buttonBox.left && box.left < buttonBox.right &&
                    box.bottom > buttonBox.top && box.top < buttonBox.bottom) return true;
            }
            return false;
        }''')
        self.assertFalse(title_is_covered, 'The close button covers the popup title')
        close.tap(timeout=2500)
        close.wait_for(state='detached', timeout=3000)

    def test_footbath_numbers_are_centered_in_their_circles(self):
        for mobile in (True, False):
            page = self.new_page(mobile=mobile)
            self.activate(page.locator('.on-tab[data-tab="baths"]'), mobile=mobile)
            # Production can load Leaflet's default marker display after the page CSS.
            page.add_style_tag(content='.leaflet-marker-icon { display: block; }')
            markers = page.locator('.on-bath-map-marker')
            self.assertEqual(markers.count(), 17)
            for index in range(markers.count()):
                with self.subTest(mobile=mobile, marker=index + 1):
                    geometry = markers.nth(index).evaluate('''marker => {
                        const circle = marker.getBoundingClientRect();
                        const number = marker.querySelector('.on-bath-map-marker-number').getBoundingClientRect();
                        return {dx: number.left + number.width / 2 - circle.left - circle.width / 2,
                                dy: number.top + number.height / 2 - circle.top - circle.height / 2,
                                halfDiagonal: Math.hypot(number.width / 2, number.height / 2),
                                innerRadius: circle.width / 2 - parseFloat(getComputedStyle(marker).borderLeftWidth)};
                    }''')
                    self.assertAlmostEqual(geometry['dx'], 0, delta=0.5)
                    self.assertAlmostEqual(geometry['dy'], 0, delta=0.5)
                    self.assertLess(geometry['halfDiagonal'], geometry['innerRadius'])

    def test_mobile_onsen_popup_close_is_handled(self):
        page = self.new_page(mobile=True)
        page.locator('.mt-marker').first.evaluate('(element) => element.click()')
        popup_close = page.locator('.leaflet-popup-close-button')
        popup_close.wait_for(state='visible')
        page.evaluate("""window.__closeClickBubbled = false;
            document.addEventListener('click', event => {
                if (event.target.closest?.('.leaflet-popup-close-button')) window.__closeClickBubbled = true;
            });""")
        popup_close.tap(timeout=3000)
        popup_close.wait_for(state='detached', timeout=3000)
        self.assertFalse(page.evaluate('window.__closeClickBubbled'), 'Popup close click escaped the map handler')

    def test_mobile_fullscreen_detail_close_button(self):
        page = self.new_page(mobile=True)
        fullscreen = page.locator(".ma-map-fullscreen")
        fullscreen.tap(timeout=5000)
        page.locator(".on-map-frame.is-fullscreen").wait_for(timeout=5000)

        # The map remains interactive inside the fullscreen frame; open details from a marker.
        markers = page.locator(".mt-marker")
        tapped = False
        for index in range(markers.count()):
            marker = markers.nth(index)
            can_tap_marker = marker.evaluate(
                """element => {
                    const box = element.getBoundingClientRect();
                    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
                    return hit === element || element.contains(hit);
                }"""
            )
            if can_tap_marker:
                marker.tap(timeout=3000)
                tapped = True
                break
        self.assertTrue(tapped, "No marker could be tapped in fullscreen")

        detail_action = page.locator(".mt-popup-detail")
        detail_action.wait_for(state="visible", timeout=3000)
        detail_action.tap(timeout=3000)
        detail_close = page.locator(".mt-dialog-close")
        detail_close.wait_for(state="visible", timeout=3000)
        detail_close.tap(timeout=3000)
        page.wait_for_function("document.querySelector('.on-detail-dialog').hidden")


if __name__ == "__main__":
    unittest.main(verbosity=2)
