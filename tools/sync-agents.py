"""Copies the roles in .agents/roles into the formats of Codex, Gemini CLI and GitHub Copilot.

python tools/sync-agents.py          write the files
python tools/sync-agents.py --check  fail when they are out of date

.agents/roles is the source. Never edit the copies.
"""
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
NOTE = "Made by tools/sync-agents.py from .agents/roles/{}. Do not edit."


def read(path):
    _, head, body = path.read_text(encoding="utf-8").split("---\n", 2)
    fields = dict(line.split(": ", 1) for line in head.strip().splitlines())
    if fields["name"] != path.stem:
        sys.exit(f"{path}: the name must be the same as the file name")
    return fields, body.strip()


def files():
    for path in sorted((ROOT / ".agents/roles").glob("*.md")):
        fields, body = read(path)
        name, about, note = fields["name"], fields["description"], NOTE.format(path.name)
        if "'''" in body:
            sys.exit(f"{path}: ''' can't be used, because it ends a text in TOML")
        yield f".codex/agents/{name}.toml", f"# {note}\nname = {json.dumps(name)}\ndescription = {json.dumps(about)}\ndeveloper_instructions = '''\n{body}\n'''\n"
        markdown = f"---\nname: {name}\ndescription: {json.dumps(about)}\n---\n\n<!-- {note} -->\n\n{body}\n"
        yield f".gemini/agents/{name}.md", markdown
        yield f".github/agents/{name}.agent.md", markdown


def main():
    wanted = {ROOT / name: text for name, text in files()}
    existing = {p for folder in (".codex/agents", ".gemini/agents", ".github/agents") for p in (ROOT / folder).glob("*")}
    if "--check" in sys.argv:
        stale = [p for p, text in wanted.items() if not p.exists() or p.read_text(encoding="utf-8") != text] + sorted(existing - set(wanted))
        if stale:
            sys.exit("Out of date, run python tools/sync-agents.py:\n" + "\n".join(str(p.relative_to(ROOT)) for p in stale))
    else:
        for p in existing - set(wanted):
            p.unlink()
        for p, text in wanted.items():
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(text, encoding="utf-8", newline="\n")
    print(f"{len(wanted) // 3} roles")


main()
