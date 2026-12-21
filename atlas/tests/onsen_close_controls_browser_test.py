import unittest

from playwright.sync_api import sync_playwright


BASE_URL = "http://127.0.0.1:4173/onsen/"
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

    def test_mobile_popup_close_remains_tappable_over_scroll_rail(self):
        page = self.new_page(mobile=True)
        markers = page.locator(".mt-marker")
        close_over_rail = False

        for index in range(markers.count()):
            marker = markers.nth(index)
            can_tap_marker = marker.evaluate(
                """element => {
                    const box = element.getBoundingClientRect();
                    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
                    return hit === element || element.contains(hit);
                }"""
            )
            if not can_tap_marker:
                continue

            marker.tap(timeout=3000)
            popup_close = page.locator(".leaflet-popup-close-button")
            popup_close.wait_for(state="visible", timeout=3000)
            close_over_rail = popup_close.evaluate(
                """button => {
                    const box = button.getBoundingClientRect();
                    const x = box.x + box.width / 2, y = box.y + box.height / 2;
                    const rail = [...document.querySelectorAll('.ma-map-scroll-rail')]
                        .find(element => {
                            const r = element.getBoundingClientRect();
                            return getComputedStyle(element).display !== 'none' &&
                                x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
                        });
                    const hit = document.elementFromPoint(x, y);
                    return Boolean(rail) && (hit === rail || rail.contains(hit));
                }"""
            )
            if close_over_rail:
                # The test is aimed at the concrete phone layout where the overlay rail
                # covers Leaflet's close target, rather than assuming one marker's position.
                break
            popup_close.tap(timeout=3000)
            popup_close.wait_for(state="detached", timeout=3000)

        self.assertTrue(close_over_rail, "No tappable marker produced a popup close control under a touch rail")
        popup_close.tap(timeout=3000)
        popup_close.wait_for(state="detached", timeout=3000)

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
