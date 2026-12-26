import os
import unittest

from playwright.sync_api import sync_playwright


BASE_URL = os.environ.get("HERITAGE_TEST_URL", "http://127.0.0.1:4173/heritage/")


class HeritagePickerBrowserTest(unittest.TestCase):
    def test_picker_is_above_map_controls_and_can_reset(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
            try:
                for width in (320, 390, 1280):
                    with self.subTest(width=width):
                        page = browser.new_page(viewport={"width": width, "height": 844}, ignore_https_errors=True)
                        page.goto(BASE_URL, wait_until="domcontentloaded")
                        trigger = page.locator('.wh-site-current')
                        trigger.click()
                        first_row = page.locator('.wh-site-options button').first
                        self.assertTrue(first_row.is_visible())
                        for offset in (25, 67, -25):
                            hit_list = first_row.evaluate('''(row, offset) => {
                                const rect = row.getBoundingClientRect();
                                const x = offset < 0 ? rect.right + offset : rect.left + offset;
                                const hit = document.elementFromPoint(x, rect.top + rect.height / 2);
                                return !!hit && row.contains(hit);
                            }''', offset)
                            self.assertTrue(hit_list, f"Map control obscures the list at width {width}, offset {offset}")
                        page.locator('.wh-site-options button[data-site="661"]').click()
                        self.assertIn('姬路城', trigger.inner_text())
                        trigger.click()
                        first_row.click(position={"x": 25, "y": 24})
                        self.assertEqual(page.locator('.wh-place-select').count(), 139)
                        page.close()
            finally:
                browser.close()


if __name__ == '__main__':
    unittest.main(verbosity=2)
