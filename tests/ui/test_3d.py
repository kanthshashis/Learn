"""The 3D desk: the tour, the picture of a case, and what happens without 3D."""
import pytest
from conftest import Site

DECIDE = ["[data-a=gut][data-v=B]", ".opts button >> nth=0", "[data-a=bet] >> nth=1"]


@pytest.fixture
def three(browser, site):
    b = browser.with_3d()
    opened = []

    def start(size="desktop", place=""):
        s = Site(b, size, True)
        opened.append(s)
        s.page.set_default_timeout(30000)
        s.open(site.replace("#home", place))
        return s

    yield start
    problems = [p for s in opened for p in s.problems]
    b.close()
    assert not problems, problems


@pytest.mark.parametrize("size", ["desktop", "phone"])
def test_first_visit_starts_with_the_tour(three, size):
    s = three(size)
    assert "Would you merge" in s.title()
    s.page.wait_for_selector(".on3 canvas")
    s.page.click("[data-a=tour1][data-v=B]")
    s.page.wait_for_function("scrollY > innerHeight * 0.9")
    assert "You blocked it" in s.page.text_content(".tsay")
    assert s.page.evaluate("document.documentElement.scrollWidth") <= s.width
    s.page.click("text=Open Learn")
    s.page.wait_for_selector("#nav1 a", state="attached")
    s.page.goto(s.page.url.split("#")[0])
    s.page.wait_for_selector("[data-a=gut]")


def test_a_case_in_3d_and_flat(three):
    s = three(place="#case-1")
    for click in DECIDE:
        s.page.click(click)
    s.page.wait_for_selector(".w3 canvas")
    s.page.wait_for_function("document.querySelector('.w3b p').textContent.startsWith('5 of 5')")
    s.page.click("[data-a=w3][data-v=back]")
    assert s.page.inner_text(".w3b p").startswith("4 of 5")
    s.page.click("[data-a=w3][data-v=swap]")
    assert not s.page.locator(".w3").count() and s.page.is_visible(".pic")
    s.go("case-3")
    for click in DECIDE:
        s.page.click(click)
    assert s.page.is_visible(".pic"), "the choice is kept"
    s.page.click("[data-a=w3][data-v=swap]")
    s.page.wait_for_selector(".w3 canvas")


def test_without_3d(visit):
    s = visit()
    s.page.evaluate("SPACE.able = () => false; HTMLCanvasElement.prototype.getContext = () => null")
    s.go("tour")
    assert s.page.is_visible(".tour .peek"), "the code is there as text"
    s.go("case-1")
    for click in DECIDE:
        s.page.click(click)
    assert s.page.is_visible(".pic") and not s.page.locator(".w3").count()
