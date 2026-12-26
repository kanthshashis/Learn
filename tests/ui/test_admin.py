"""Writing, approving and publishing content, roles, reports and settings."""
import pytest


def approve(s, item):
    s.role("admin")
    s.go("queue-" + item)
    for box in s.page.locator("[data-e2=rv]").all():
        box.check()
    s.page.click("#appr")
    s.page.wait_for_timeout(150)


def editor_id(s):
    s.page.wait_for_function("location.hash.startsWith('#edit-')")
    return s.page.evaluate("location.hash.slice(6)")


@pytest.mark.parametrize("size", ["desktop", "phone"])
def test_from_draft_to_live(visit, size):
    s = visit(size)
    s.go("people")
    assert "People" not in s.title(), "a learner can't open administration"

    # a course, drafted with AI
    s.role("author")
    s.go("create-course")
    s.page.fill("#aisrc", "safe scheduled jobs for operations teams")
    s.page.click("[data-e=aidraft]")
    course = editor_id(s)
    for i in (0, 1):
        s.page.click(f'[data-e=ch][data-v="{i}"]')
        s.page.click("[data-e=aichap]")
        s.page.wait_for_timeout(500)
    s.page.click("[data-e=tab][data-v=lab]")
    s.page.fill('[data-w$="lab.code"]', "lock();\nrun();\nunlock();")
    s.page.click("[data-e=defadd]")
    s.page.fill('[data-w$="defects.0.n"]', "No expiry")
    s.page.fill('[data-w$="defects.0.l"]', "1")
    s.page.fill('[data-w$="defects.0.d"]', "A crash keeps the lock")
    s.page.click("[data-e=tab][data-v=prev]")
    assert s.page.is_enabled("#subm"), s.page.inner_text("#chk")
    s.page.click("#subm")
    s.go("queue-" + course)
    assert not s.page.locator("#appr").count(), "nobody approves their own work"
    approve(s, course)
    s.role("learner")
    s.go(course)
    s.go(course + "-1")
    s.go(course + "-lab")
    s.page.click(".pr button >> nth=0")
    s.page.click("[data-a=subReview]")
    assert "passed" in s.page.inner_text(".verdict h2").lower()

    # a case
    s.role("author")
    s.go("create-case")
    s.page.fill("#aisrc", "leave policy change")
    s.page.click("[data-e=aidraft]")
    case = editor_id(s)
    s.page.click("#subm")
    approve(s, case)
    s.go("case-u1000")
    assert s.title() == "Leave policy change"

    # a path that uses both, assigned to a team
    s.role("author")
    s.go("create-path")
    s.page.click("[data-e=blank]")
    path = editor_id(s)
    s.page.fill('[data-w$="|name"]', 'New starter "A" <b>')
    s.page.fill('[data-w$="|who"]', "New people")
    for step in ("c:" + course, "k:u1000"):
        s.page.select_option("#stsel", step)
        s.page.click("[data-e=stadd]")
    s.page.click("#subm")
    approve(s, path)
    s.role("lead")
    s.go("assign")
    s.page.select_option("#as1", "p:" + path)
    s.page.fill("#as4", "Two double runs last month")
    s.page.click("[data-e=assign]")
    s.role("learner")
    s.go("home")
    assert "New starter" in s.page.inner_text("main")

    # everything is still there after a reload
    s.page.reload()
    s.page.wait_for_selector("main h1, main h2")
    assert s.page.evaluate("DB.get('content').length") >= 2


def test_supplier_settings(visit):
    s = visit()
    s.role("admin")
    s.go("models")
    for supplier, key in {"gemini": "GEMINI_API_KEY", "azure": "AZURE_OPENAI_API_KEY", "ollama": "no key", "compatible": "LLM_API_KEY", "openai": "OPENAI_API_KEY"}.items():
        s.page.select_option("#b-ai-provider", supplier)
        s.page.wait_for_timeout(100)
        text = s.page.inner_text("main")
        assert f"llm.provider={supplier}" in text and key in text
    s.page.click("[data-e=aitest]")
    s.page.wait_for_timeout(300)
    assert s.page.inner_text("#aitst")


def test_brand_and_starter_pack(visit):
    s = visit()
    s.role("admin")
    s.go("settings")
    s.page.fill("#b-org-product", "Academy")
    s.page.fill("#hexc", "#ffee00")
    assert s.page.inner_text("#hexst"), "a colour that is too light is refused"
    s.go("settings-content")
    s.page.click('[data-e=tog][data-v="org|pack"]')
    s.role("learner")
    for place in ("home", "courses", "cases", "today", "recall", "record"):
        s.go(place)
    assert s.page.evaluate("document.title").startswith("Academy") or "Academy" in s.page.evaluate("document.title")


def test_search(visit):
    s = visit("phone")
    s.page.keyboard.press("Control+k")
    s.page.fill("#fin", "retry")
    s.page.keyboard.press("Enter")
    s.page.wait_for_timeout(200)
    assert "#" in s.page.evaluate("location.hash")
