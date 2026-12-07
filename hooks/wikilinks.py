"""MkDocs hook: resolve Obsidian ``[[wikilinks]]`` against page slugs.

Source pages come from an Obsidian vault, where cross-references are written
as ``[[00 - Track Overview]]``. Page files here use kebab-case slugs, so a
wikilink target is slugified the same way and linked if that page exists in
this repo. Targets that live in other training tracks (not in this repo)
render as plain text rather than raw brackets.

Wikilinks inside fenced code blocks and inline code spans are left alone:
shell snippets legitimately contain ``[[ ... ]]`` tests and grep patterns.

``[[man:systemctl(1)]]`` renders as a man page badge linking to the Rocky
Linux man page site configured as ``extra.man_site`` in mkdocs.yml.

``[[promise:secrecy]]``, ``[[pq:hndl]]``, ``[[state:hybrid]]`` and
``[[fence:in]]`` render as chips for the "Locks, Keys and Proof" series
(modules 60 to 69). The wording of every chip lives in ``CHIPS`` below, so a
page never spells it. An unknown family value, a chip inside a heading or
inside an HTML attribute stops the build. See STYLE.md, "Crypto series
components (modules 60-69)".
"""

import re

from mkdocs.exceptions import PluginError

_WIKILINK = re.compile(r"\[\[([^\[\]]+)\]\]")
# Fenced code blocks (``` / ~~~) and inline code spans, kept verbatim.
_PROTECTED = re.compile(
    r"(?ms)(^[ \t]*(?P<fence>```+|~~~+).*?^[ \t]*\2[ \t]*$|`+[^`\n]*`+)"
)

_MAN = re.compile(r"^man:\s*([\w.+:-]+)\((\w+)\)$")
_CHIP = re.compile(r"^(promise|pq|state|fence|rh):([a-z-]+)$")

CHIPS = {
    "promise": {
        "secrecy": "Secrecy",
        "integrity": "Integrity",
        "authenticity": "Authenticity",
        "agreement": "Agreement",
    },
    "pq": {
        "hndl": "Harvest now, decrypt later",
        "forgery": "Future forgery",
        "neither": "No quantum exposure",
    },
    "state": {
        "hybrid": "Hybrid on",
        "classical": "Still classical",
        "pending": "In progress",
    },
    "fence": {
        "in": "Follows crypto-policies",
        "out": "Ignores crypto-policies",
    },
}

_slugs = set()
_man_site = "https://rockyman.org/"


def _slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def on_config(config, **kwargs):
    global _man_site
    _man_site = (config.get("extra") or {}).get("man_site", _man_site)
    return config


def on_files(files, config, **kwargs):
    _slugs.clear()
    for f in files:
        if f.src_path.endswith(".md"):
            _slugs.add(_slugify(f.src_path[: -len(".md")]))
    return files


def _chip(family: str, value: str, page: str) -> str:
    if family not in CHIPS:
        raise PluginError(
            f"{page}: [[{family}:{value}]] is not a chip in this course. "
            f"Use one of: {', '.join(sorted(CHIPS))}."
        )
    word = CHIPS[family].get(value)
    if word is None:
        raise PluginError(
            f"{page}: unknown chip [[{family}:{value}]]. "
            f"Known {family} values: {', '.join(CHIPS[family])}."
        )
    return (
        f'<span class="chip" data-chip="{family}-{value}">'
        f'<span class="chip__icon" aria-hidden="true"></span>{word}</span>'
    )


def _check_chip_place(text: str, start: int, page: str, chip: str) -> None:
    line_start = text.rfind("\n", 0, start) + 1
    before = text[line_start:start]
    if re.match(r"^[ \t]*#{1,6}[ \t]", before):
        raise PluginError(f"{page}: chip {chip} is inside a heading. Put it on the first line under the heading.")
    tag_open = before.rfind("<")
    if tag_open != -1 and before.rfind(">") < tag_open:
        raise PluginError(f"{page}: chip {chip} is inside an HTML tag or attribute. Put it in the text instead.")


def _replace(match: re.Match, page: str = "", text: str = "") -> str:
    chip = _CHIP.match(match.group(1).strip())
    if chip:
        _check_chip_place(text, match.start(), page, match.group(0))
        return _chip(chip.group(1), chip.group(2), page)
    man = _MAN.match(match.group(1).strip())
    if man:
        name, section = man.groups()
        return (
            f'<a class="man-ref" href="{_man_site}" title="Read {name}({section}) '
            f'on Rocky Linux: run man {section} {name}">{name}({section})</a>'
        )
    target, _, alias = match.group(1).partition("|")
    text = (alias or target).strip()
    slug = _slugify(target.strip())
    if slug in _slugs:
        return f"[{text}]({slug}.md)"
    return text


def on_page_markdown(markdown, page=None, **kwargs):
    src = page.file.src_path if page is not None else "page"
    # _PROTECTED has two capture groups, so re.split yields repeating triples
    # of (plain text, protected chunk, fence marker). Rewrite only the plain
    # segments; emit protected chunks verbatim and drop the fence markers.
    out = []
    for i, part in enumerate(_PROTECTED.split(markdown)):
        if part is None:
            continue
        if i % 3 == 0:
            out.append(_WIKILINK.sub(lambda m: _replace(m, src, part), part))
        elif i % 3 == 1:
            out.append(part)
    return "".join(out)
