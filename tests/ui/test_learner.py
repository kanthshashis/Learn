"""What a learner does: courses, cases, a review of their own change, the coach, and the site without AI."""
import pytest

COURSES = "window.LEARN.courses().find(c => c.id === id)"
CODE = "void add(long id) {\n    int n = count.get(id);\n    count.put(id, n + 1);\n}"


@pytest.mark.parametrize("size", ["desktop", "phone"])
def test_every_page_opens(visit, size):
    s = visit(size)
    s.role("admin")
    for place in "home courses cases fridays friday-1 recall record achievements paths path-ai studio create create-course create-case create-path queue team org assign people people-roles people-teams models models-tasks models-safety models-use settings settings-features settings-content settings-backup connect audit leaders trainer trial today case-new".split():
        s.go(place)


@pytest.mark.parametrize("size", ["desktop", "phone"])
def test_every_course(visit, size):
    s = visit(size)
    for course in s.page.evaluate("window.LEARN.courses().map(c => c.id)"):
        s.go(course)
        s.go(f"{course}-1")
        chapters = s.page.evaluate(f"id => {COURSES}.lessons.length", course)
        assert chapters >= 4
        for part in [*range(2, chapters + 1), "lab", "project", "impact"]:
            s.go(f"{course}-{part}")


def test_exam_and_lab(visit):
    s = visit()
    s.go("agents-1")
    s.go("agents-exam")
    for i, answer in enumerate(s.page.evaluate(f"id => {COURSES}.exam.map(q => q[2])", "agents")):
        s.page.check(f'input[name=e{i}][value="{answer}"]')
    s.page.click("[data-a=subExam]")
    s.go("agents-lab")
    for line in s.page.evaluate(f"id => {COURSES}.lab.defects.map(d => d.l[0])", "agents"):
        s.page.click(f'.pr [data-v="{line}"]')
    s.page.click("[data-a=subReview]")
    assert "passed" in s.page.inner_text(".verdict h2").lower()


@pytest.mark.parametrize("size", ["desktop", "phone"])
def test_every_case(visit, size):
    s = visit(size)
    count = s.page.evaluate("CASES.length")
    for n in range(1, count + 1):
        s.go(f"case-{n}")
        s.page.click(f"[data-a=gut][data-v={'AB'[n % 2]}]")
        if s.page.locator(".opts button").count():
            s.page.click(".opts button >> nth=0")
        s.page.click("[data-a=bet] >> nth=1")
        assert s.page.locator(".res1 h2").count()
    s.page.reload()
    s.go("record")
    s.go("today")


def test_review_of_your_own_change(visit):
    s = visit()
    s.go("trial")
    s.page.click("[data-a=towni]:not(:disabled)")
    s.page.fill("#tcode", CODE)
    s.page.click("[data-a=tgo]")
    assert not s.page.locator("[data-a=tlock]").count(), "nothing is sent before the person agrees"
    s.page.check("#tok")
    s.page.click("[data-a=tgo]")
    s.page.click('[data-a=tline][data-v="2"]')
    s.page.click("[data-a=tv][data-v=B]")
    s.page.click("[data-a=ts] >> nth=2")
    s.page.click("[data-a=tlock]")
    s.page.click('[data-v="1:out"]')
    text = s.page.inner_text("main")
    assert "totally invented" not in text, "a claim that quotes no real line is dropped"
    assert "count.get" not in s.page.evaluate("JSON.stringify(localStorage)"), "pasted code is not saved"


def test_coach_hides_secrets_and_knows_no_answer(visit):
    s = visit()
    s.go("case-1")
    s.page.evaluate("document.querySelector('[data-a=askln]').click()")
    s.page.fill("#co-in", 'why? password = "summer2027!" ask ravi@company.com')
    s.page.click("#co-go")
    s.page.wait_for_selector("#co-log .co:not(.wait)")
    assert "<img" in s.page.inner_text("#co-log"), "the answer is shown as text"
    sent = s.page.evaluate("asked.at(-1)")
    assert "summer2027" not in sent and "ravi@company.com" not in sent
    assert s.page.evaluate("CASES[0].why") not in sent, "the coach must not know the answer before the decision"


def test_a_failing_model_is_explained(visit):
    s = visit()
    s.page.evaluate("window.failWith = 'rate_limited'")
    s.go("case-1")
    s.page.evaluate("document.querySelector('[data-a=askln]').click()")
    s.page.fill("#co-in", "why?")
    s.page.click("#co-go")
    s.page.wait_for_selector("#co-log .co:not(.wait)")
    assert "Wait a moment" in s.page.inner_text("#co-log")


def test_without_ai(visit):
    s = visit(ai=False)
    assert not s.page.is_visible("#askb")
    s.go("case-1")
    s.page.click("[data-a=gut][data-v=A]")
    assert not s.page.locator(".aio:visible").count()


def test_json_is_found_in_a_chatty_answer(visit):
    s = visit()
    parse = "t => { try { return AI.parse(t) } catch (e) { return e.code } }"
    fence = "```"
    assert s.page.evaluate(parse, 'Sure [as asked]: ' + fence + 'json\n{"a": "' + fence + 'x}' + fence + '", "b": [1]}\n' + fence + ' Hope {this} helps') == {"a": fence + "x}" + fence, "b": [1]}
    assert s.page.evaluate(parse, '[{"a": 1}]') == [{"a": 1}]
    for broken in ("no JSON", '{"a": "cut off', "{}"):
        assert s.page.evaluate(parse, broken) == "invalid_json"


@pytest.mark.parametrize("size", ["desktop", "phone"])
def test_home_starts_with_a_decision(visit, size):
    s = visit(size)
    assert "Would you approve it?" in s.page.inner_text("main")
    s.page.click('[data-a=cl][data-v="2"]')
    s.page.click("[data-a=gut][data-v=B]")
    s.page.click(".opts button >> nth=0")
    s.page.click("[data-a=bet] >> nth=1")
    s.page.wait_for_selector(".res1 h2")
    assert s.page.evaluate("location.hash").startswith("#case-")
