#!/usr/bin/env python3
"""
Extract structured Dhammapada commentary stories (Chapters 2–26) from
'Treasury of Truth: Illustrated Dhammapada' (Ven. Weragoda Sarada Maha Thero, 1993;
illustrations by P. Wickramanayaka) into src/data/dhp-stories/chapter-XX.json.

Requires:
  - tmp/dhp_text.txt   (pdftotext tmp/dhammapada_illustrated.pdf tmp/dhp_text.txt)
  - tmp/dhp_layout.txt (pdftotext -layout tmp/dhammapada_illustrated.pdf tmp/dhp_layout.txt)

By default, preserves hand-curated src/data/dhp-stories/chapter-01.json.
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import re
import sys
import unicodedata
from pathlib import Path

SOURCE_CREDIT = (
    "Text & commentary adapted from Treasury of Truth: Illustrated Dhammapada "
    "by Ven. Weragoda Sarada Maha Thero (1993); illustrations by P. Wickramanayaka. "
    "Reproduced with acknowledgement for free distribution."
)

# Exact legacy PDF Pali font -> Unicode mapping verified across the entire 1,676-page PDF
LEGACY_PALI_MAP = str.maketrans(
    {
        "\u00e0": "ā",  # à
        "\u00e2": "Ā",  # â
        "\u00e3": "ī",  # ã
        "\u00e5": "ū",  # å
        "\u00fc": "ṁ",  # ü (niggahīta, matching site's ṁ convention)
        "\u00a4": "ñ",  # ¤
        "\u00a5": "Ñ",  # ¥
        "\u00f5": "ṇ",  # õ
        "\u00f1": "ṭ",  # ñ
        "\u00f3": "ḍ",  # ó
        "\u00ef": "ṅ",  # ï
        "\u00eb": "ḷ",  # ë
        "\u00f2": "ṭ",  # ò (1 occurrence: òhāne)
    }
)

LIGATURE_FIXES = (
    ("\ufb01", "fi"),
    ("\ufb02", "fl"),
)

# True compound prefixes that should stay hyphenated across line breaks
KEEP_HYPHEN_PREFIXES = {
    "self",
    "non",
    "well",
    "ill",
    "all",
    "co",
    "ex",
    "mid",
    "anti",
    "half",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "twenty",
    "thirty",
    "forty",
    "fifty",
    "sixty",
    "seventy",
    "eighty",
    "ninety",
    "hundred",
    "old",
    "new",
    "high",
    "low",
    "long",
    "short",
    "evil",
    "good",
    "fellow",
    "brother",
    "sister",
    "father",
    "mother",
    "son",
    "daughter",
    "son-in",
    "father-in",
    "mother-in",
    "brother-in",
    "sister-in",
    "daughter-in",
    "maid-of",
    "maids-of",
    "man-of",
    "men-of",
    "out-of",
    "so-called",
    "wrong",
    "right",
    "dhamma",
    "almsgiving",
    "alms",
    "ox",
    "bullock",
    "king",
    "queen",
    "world",
    "heaven",
    "earth",
    "life",
    "death",
    "mind",
    "heart",
    "hand",
    "foot",
    "eye",
    "ear",
    "gold",
    "silver",
    "lotus",
    "saffron",
    "yellow",
    "white",
    "black",
    "red",
    "blue",
    "green",
    "sweet",
    "bitter",
    "hard",
    "soft",
    "open",
    "close",
    "wide",
    "deep",
    "full",
    "empty",
    "ever",
    "never",
    "near",
    "far",
    "cross",
    "up",
    "down",
    "in",
    "out",
    "over",
    "under",
    "after",
    "before",
    "first",
    "second",
    "third",
    "seven-year",
    "eight-year",
    "sixteen-year",
    "hundred-thousand",
}

STORY_HDR_RE = re.compile(
    r"^(\d{1,2})\s*\(\s*(\d{1,2})\s*\)\s*(?:\(\s*\d+\s*\)\s*)?(.+?)\s*\(Verses?\s+([^)]+)\)\s*$"
)


def decode_pali(text: str) -> str:
    for src, dst in LIGATURE_FIXES:
        text = text.replace(src, dst)
    return text.translate(LEGACY_PALI_MAP)


def strip_diacritics(s: str) -> str:
    return "".join(
        ch for ch in unicodedata.normalize("NFD", s) if unicodedata.category(ch) != "Mn"
    )


def load_dictionary() -> set[str]:
    words: set[str] = set()
    dict_path = Path("/usr/share/dict/words")
    if dict_path.exists():
        with dict_path.open("r", encoding="utf-8", errors="ignore") as f:
            for line in f:
                w = line.strip().lower()
                if w:
                    words.add(w)
    return words


def load_chapters_meta() -> dict[int, dict]:
    """Read canonical chapter slugs, Pāli/English titles, and *vatthu titles from src/content/pli/dhp/*.md."""
    files = sorted(
        glob.glob("src/content/pli/dhp/*.md"),
        key=lambda p: int(re.search(r"dhp(\d+)", os.path.basename(p)).group(1)),
    )
    meta: dict[int, dict] = {}
    for ch_num, fp in enumerate(files, 1):
        slug = os.path.basename(fp).replace(".md", "")
        m_range = re.match(r"dhp(\d+)-(\d+)", slug)
        v_start, v_end = int(m_range.group(1)), int(m_range.group(2))
        text = Path(fp).read_text(encoding="utf-8")
        title_m = re.search(r"^title:\s*(.+)$", text, re.M)
        full_title = title_m.group(1).strip() if title_m else slug
        # e.g. "Appamādavagga - Chapter 2 - Diligence"
        parts = [p.strip() for p in full_title.split(" - ")]
        pali_title = parts[0] if parts else full_title
        eng_title = parts[-1] if len(parts) >= 2 else full_title

        vatthus: dict[int, str] = {}
        for vm in re.finditer(r"^####\s+(\d+)\s+(.+)$", text, re.M):
            vatthus[int(vm.group(1))] = vm.group(2).strip()

        meta[ch_num] = {
            "chapterNumber": ch_num,
            "chapterSlug": slug,
            "paliTitle": pali_title,
            "englishTitle": eng_title,
            "verseRange": [v_start, v_end],
            "vatthus": vatthus,
        }
    return meta


def load_person_matchers() -> list[tuple[str, list[re.Pattern]]]:
    """Build conservative, high-precision regex matchers from src/data/personMappings.json."""
    pm = json.loads(Path("src/data/personMappings.json").read_text(encoding="utf-8"))
    # Exclude overly generic / ambiguous single-token names that cause false positives
    skip_slugs = {
        "buddha",
        "gotama",
        "the-buddha",
        "monk",
        "brahmin",
        "king",
        "queen",
        "prince",
        "princess",
        "brahma",
        "mara",
        "sakka",
        "deva",
        "naga",
        "yakkha",
    }
    # Explicitly curated aliases for prominent Dhammapada commentary figures
    explicit_aliases: dict[str, list[str]] = {
        "sariputta": ["Sāriputta", "Upatissa"],
        "mahamoggallana": ["Mahāmoggallāna", "Moggallāna", "Kolita"],
        "ananda": ["Ānanda"],
        "mahakassapa": ["Mahākassapa", "Kassapa"],
        "anuruddha": ["Anuruddha"],
        "upali": ["Upāli"],
        "rahula": ["Rāhula"],
        "nanda": ["Monk Nanda", "Venerable Nanda", "Prince Nanda"],
        "devadatta": ["Devadatta"],
        "anathapindika": ["Anāthapiṇḍika"],
        "visakha-migaramata": ["Visākhā"],
        "sakka-lord-of-the-gods": ["Sakka"],
        "king-pasenadi-of-kosala": ["King Pasenadi", "Pasenadi"],
        "king-bimbisara": ["Bimbisāra"],
        "king-ajatasattu": ["Ajātasattu"],
        "king-udena": ["King Udena", "Udena"],
        "king-suddhodana": ["Suddhodana"],
        "mahapajapati-gotami": ["Mahāpajāpatī", "Pajāpatī Gotamī"],
        "khema": ["Khemā"],
        "uppalavanna": ["Uppalavaṇṇā"],
        "patacara": ["Paṭācārā"],
        "kisagotami": ["Kisāgotamī", "Kisā Gotamī"],
        "angulimala": ["Aṅgulimāla"],
        "jivaka": ["Jīvaka"],
        "assaji": ["Assaji"],
        "pukkusa": ["Pukkusa"],
        "bahiya": ["Bāhiya"],
        "cunda": ["Cunda"],
        "meghiya": ["Meghiya"],
        "pilindavaccha": ["Pilindavaccha"],
        "pindolabharadvaja": ["Piṇḍolabhāradvāja"],
        "revata": ["Revata"],
        "sivali": ["Sīvalī"],
        "subhuti": ["Subhūti"],
        "vakkali": ["Vakkali"],
        "dabba-mallaputta": ["Dabba"],
        "bakula": ["Bākula"],
        "culapanthaka": ["Cūḷapanthaka", "Cūlapanthaka"],
        "mahapanthaka": ["Mahāpanthaka"],
        "samavati": ["Sāmāvatī", "Sāmāvati"],
        "magandiya": ["Māgandiyā", "Māgandiya"],
        "mallika": ["Queen Mallikā", "Mallikā"],
        "suppiya": ["Suppiyā"],
        "citta-the-householder": ["Citta the Householder", "Householder Citta"],
        "hatthaka": ["Hatthaka"],
        "mendaka": ["Meṇḍaka"],
        "ghosaka": ["Ghosaka"],
        "kaludayi": ["Kāḷudāyī", "Kāludāyi"],
        "udayi": ["Udāyī", "Udāyi"],
        "channa": ["Channa"],
        "kappina": ["Mahākappina", "Kappina"],
        "kumara-kassapa": ["Kumāra Kassapa", "Kumārakassapa"],
        "srona-kolivisa": ["Soṇa Koḷivisa"],
        "sela": ["Sela"],
        "ratthapala": ["Raṭṭhapāla"],
        "tissa": ["Monk Tissa", "Venerable Tissa", "Thera Tissa"],
        "saccaka": ["Saccaka"],
        "ambapali": ["Ambapālī", "Ambapāli"],
        "mara": ["Māra"],
    }

    valid_slugs: dict[str, dict] = {}
    for group in pm.values():
        for slug, info in group.items():
            valid_slugs[slug] = info

    matchers: list[tuple[str, list[re.Pattern]]] = []
    seen: set[str] = set()

    # 1. Explicit curated aliases for slugs present in personMappings.json
    for slug, names in explicit_aliases.items():
        if slug not in valid_slugs:
            continue
        pats = [
            re.compile(r"\b" + re.escape(strip_diacritics(n)) + r"\b", re.I)
            for n in names
        ]
        matchers.append((slug, pats))
        seen.add(slug)

    # 2. Remaining distinctive names from personMappings.json (only full distinctive names >= 6 chars)
    honorific_re = re.compile(
        r"^(?:Venerable|Bhikkhu|Bhikkhunī|Nun|Monk|King|Queen|Prince|Princess|Brahmin|"
        r"Householder|Wanderer|Ascetic|Laywoman|Layman|Deva|Devaputta|Yakkha|Brahmā|"
        r"General|Treasurer|Banker|Elder|Thera|Therī)\s+",
        re.I,
    )
    for slug, info in valid_slugs.items():
        if slug in seen or slug in skip_slugs:
            continue
        title = info.get("title", "").strip()
        if not title:
            continue
        bare = honorific_re.sub("", title).strip()
        bare_ascii = strip_diacritics(bare)
        # Skip short or multi-word generic descriptions like "A Certain Monk"
        if (
            len(bare_ascii) < 6
            or " " in bare_ascii
            or bare_ascii.lower()
            in {
                "gotama",
                "buddha",
                "kassapa",
                "tissa",
                "nanda",
                "brahma",
                "bharadvaja",
                "kaccana",
                "moggallana",
                "gotami",
                "visakha",
                "ananda",
                "devadatta",
                "sariputta",
                "sakka",
                "cunda",
                "udayi",
                "subhadda",
                "sunita",
                "bhaddiya",
                "nandaka",
            }
        ):
            continue
        pats = [re.compile(r"\b" + re.escape(bare_ascii) + r"\b")]
        matchers.append((slug, pats))

    return matchers


def detect_persons(text: str, title: str, matchers: list[tuple[str, list[re.Pattern]]]) -> list[str]:
    haystack = strip_diacritics(f"{title} {text}")
    found: list[str] = []
    for slug, pats in matchers:
        if any(p.search(haystack) for p in pats):
            found.append(slug)
    return found[:6]


def join_lines_cleanly(lines: list[str], dictionary: set[str]) -> str:
    """Join wrapped lines within a paragraph, smartly resolving soft line-break hyphens."""
    if not lines:
        return ""
    out = lines[0].strip()
    for raw in lines[1:]:
        nxt = raw.strip()
        if not nxt:
            continue
        if out.endswith("-") and not out.endswith("--") and nxt and nxt[0].isalpha():
            # Split last word fragment before hyphen and first word fragment of next line
            m_prev = re.search(r"([A-Za-zĀāĪīŪūṀṁṂṃṄṅÑñṬṭḌḍṆṇḶḷ'-]+)-$", out)
            m_next = re.match(r"^([A-Za-zĀāĪīŪūṀṁṂṃṄṅÑñṬṭḌḍṆṇḶḷ]+)", nxt)
            if m_prev and m_next:
                left = m_prev.group(1)
                right = m_next.group(1)
                left_low = strip_diacritics(left).lower()
                joined_ascii = strip_diacritics(left + right).lower()
                # Decide whether to drop the soft hyphen or keep a real compound hyphen
                keep_hyphen = False
                if left_low in KEEP_HYPHEN_PREFIXES:
                    keep_hyphen = True
                elif right[0].isupper() and left[0].isupper():
                    # e.g. Janapada-Kalyāṇī
                    keep_hyphen = True
                elif joined_ascii not in dictionary and (
                    strip_diacritics(left).lower() in dictionary
                    and strip_diacritics(right).lower() in dictionary
                    and len(left) >= 3
                    and len(right) >= 3
                ):
                    # Both halves are standalone English words and their concatenation isn't -> likely compound
                    keep_hyphen = True

                if keep_hyphen:
                    out = out + nxt
                else:
                    out = out[:-1] + nxt
                continue
        out = out + " " + nxt
    return out


def clean_prose(text: str, dictionary: set[str] | None = None) -> str:
    text = decode_pali(text)
    # Collapse multiple spaces
    text = re.sub(r"[ \t]{2,}", " ", text)
    # Fix inline soft-hyphenation artifacts left inside PDF lines (e.g. "con- finement")
    if dictionary:
        def _fix_inline_hyphen(m: re.Match) -> str:
            joined = (m.group(1) + m.group(2)).lower()
            if joined in dictionary:
                return m.group(1) + m.group(2)
            return m.group(0)
        text = re.sub(r"\b([A-Za-z]{2,})-\s+([a-z]{2,})\b", _fix_inline_hyphen, text)
    # Fix stray space before punctuation
    text = re.sub(r"\s+([,.;:?!])", r"\1", text)
    # Fix space inside opening/closing curly quotes
    text = re.sub(r"“\s+", "“", text)
    text = re.sub(r"\s+”", "”", text)
    text = re.sub(r"\(\s+", "(", text)
    text = re.sub(r"\s+\)", ")", text)
    # Normalize spaced dashes
    text = re.sub(r"\s*–\s*", " — ", text) if " – " in text else text
    return text.strip()


def make_summary(title: str, paragraphs: list[str]) -> str:
    """Create a concise, clean 1-sentence card summary from the story prose."""
    # Prefer a substantive sentence (skip pure framing if too generic, or combine cleanly)
    full = " ".join(paragraphs)
    # Split into sentences carefully (avoid splitting on Mr., Ven., etc.)
    sents = re.split(r"(?<=[.!?])\s+(?=[A-ZĀĪŪ“‘])", full)
    if not sents:
        return title
    first = sents[0].strip()
    if len(first) < 95 and len(sents) >= 2:
        cand = f"{first} {sents[1].strip()}"
        if len(cand) <= 230:
            return cand
    if len(first) <= 220:
        return first
    # Trim cleanly at word boundary
    cut = first[:215].rsplit(" ", 1)[0].rstrip(",;:")
    return cut + "…"


def clean_title(raw: str) -> str:
    t = clean_prose(raw)
    t = re.sub(r"\s+", " ", t).strip()
    # Fix occasional weird OCR spacing like "V alues"
    t = re.sub(r"\b([A-Z])\s+([a-z]{2,})\b", lambda m: m.group(1) + m.group(2) if m.group(1) not in ("A", "I") else m.group(0), t)
    return t


def extract_all(include_ch1: bool = False) -> None:
    dictionary = load_dictionary()
    chapters_meta = load_chapters_meta()
    person_matchers = load_person_matchers()

    raw_plain_pages = Path("tmp/dhp_text.txt").read_text(encoding="utf-8").split("\f")
    raw_layout_pages = Path("tmp/dhp_layout.txt").read_text(encoding="utf-8").split("\f")
    assert len(raw_plain_pages) == len(raw_layout_pages), "Page count mismatch between plain and layout text"

    # 1. Identify all 423 verse pages and extract their moral captions from plain text
    verse_page_set: set[int] = set()
    verse_captions: dict[int, str] = {}
    for idx in range(55, len(raw_plain_pages)):
        ptxt = raw_plain_pages[idx].strip()
        if not ptxt or not re.search(r"\(\d{1,2}:\d{1,2}\)", ptxt):
            continue
        lines = [l.strip() for l in ptxt.splitlines() if l.strip()]
        for li, line in enumerate(lines[:5]):
            m = re.match(r"^(\d{1,3})\.(?:\s|…|$)", line)
            if m:
                v = int(m.group(1))
                if 1 <= v <= 423 and v not in verse_captions:
                    verse_page_set.add(idx)
                    cap = clean_prose(" ".join(lines[:li]).strip())
                    # Fix occasional spaced capital letters like "V alues"
                    cap = re.sub(
                        r"\b([A-Z])\s+([a-z]{2,})\b",
                        lambda mm: mm.group(1) + mm.group(2) if mm.group(1) not in ("A", "I") else mm.group(0),
                        cap,
                    )
                    verse_captions[v] = cap
                    break

    assert len(verse_captions) == 423, f"Expected 423 verse captions, found {len(verse_captions)}"

    # 2. Find all 302 story headers in layout pages
    story_entries: list[dict] = []
    for idx in range(55, len(raw_layout_pages)):
        if idx in verse_page_set:
            continue
        lines = raw_layout_pages[idx].splitlines()
        i = 0
        while i < len(lines):
            s = lines[i].strip()
            if re.match(r"^\d{1,2}\s*\(\s*\d{1,2}\s*\)", s):
                matched = None
                span = 1
                for k in (1, 2, 3):
                    cand = " ".join(l.strip() for l in lines[i : i + k] if l.strip())
                    m = STORY_HDR_RE.match(cand)
                    if m:
                        matched = m
                        span = k
                        break
                if matched:
                    ch = int(matched.group(1))
                    num = int(matched.group(2))
                    title = clean_title(matched.group(3))
                    vspec = matched.group(4).strip()
                    nums = [int(x) for x in re.findall(r"\d+", vspec)]
                    if ("-" in vspec or "–" in vspec or "to" in vspec.lower()) and len(nums) == 2:
                        nums = list(range(nums[0], nums[1] + 1))
                    story_entries.append(
                        {
                            "page_idx": idx,
                            "start_line": i + span,
                            "chapter": ch,
                            "num": num,
                            "title": title,
                            "verses": nums,
                        }
                    )
                    i += span
                    continue
            i += 1

    assert len(story_entries) == 302, f"Expected 302 stories, got {len(story_entries)}"

    # 3. Extract paragraphs for each story using layout indentation
    by_chapter: dict[int, list[dict]] = {ch: [] for ch in range(1, 27)}
    # Chapter 1 has 14 hand-curated stories (storyIndex 1..14)
    running_story_index = 0 if include_ch1 else 14

    for si, entry in enumerate(story_entries):
        ch = entry["chapter"]
        if ch == 1 and not include_ch1:
            continue
        running_story_index += 1

        p_idx = entry["page_idx"]
        l_idx = entry["start_line"]
        next_p = story_entries[si + 1]["page_idx"] if si + 1 < len(story_entries) else len(raw_layout_pages)

        paragraphs: list[list[str]] = []
        current_para: list[str] = []
        found_stop = False

        for pi in range(p_idx, min(next_p + 1, len(raw_layout_pages))):
            if pi in verse_page_set:
                continue
            plines = raw_layout_pages[pi].splitlines()
            start_li = l_idx if pi == p_idx else 0
            end_li = len(plines)
            if si + 1 < len(story_entries) and pi == story_entries[si + 1]["page_idx"]:
                # Stop before the moral headline above next story header
                end_li = max(0, story_entries[si + 1]["start_line"] - 2)

            for li in range(start_li, end_li):
                raw_line = plines[li]
                st = raw_line.strip()
                if not st:
                    continue
                if (
                    re.match(r"^Explanatory\s+Translation\b", st, re.I)
                    or re.match(r"^Commentary\s*$", st)
                    or re.match(r"^Chapter\s+\d+\b", st)
                ):
                    found_stop = True
                    break
                # Skip standalone page number near top or bottom of page
                if re.match(r"^\d{2,4}$", st) and (li >= len(plines) - 3 or li <= 1):
                    continue

                leading_spaces = len(raw_line) - len(raw_line.lstrip(" "))
                # New paragraph if indented >= 4 spaces (standard 7-space indent in this PDF)
                is_new_para = leading_spaces >= 4 and len(current_para) > 0
                # Also start new paragraph if this is the very first line of the story
                if not current_para:
                    current_para.append(st)
                elif is_new_para:
                    paragraphs.append(current_para)
                    current_para = [st]
                else:
                    current_para.append(st)

            if found_stop:
                break

        if current_para:
            paragraphs.append(current_para)

        clean_paras = [
            clean_prose(join_lines_cleanly([decode_pali(l) for l in p_lines], dictionary), dictionary)
            for p_lines in paragraphs
            if p_lines
        ]
        clean_paras = [p for p in clean_paras if p]

        # Build story object
        verses = entry["verses"]
        slug = f"dhp{verses[0]}" if len(verses) == 1 else f"dhp{verses[0]}-{verses[-1]}"
        ch_meta = chapters_meta[ch]
        vatthu = ch_meta["vatthus"].get(verses[0], "")
        if not vatthu:
            # Fallback to any verse in this story that has a vatthu
            for v in verses:
                if v in ch_meta["vatthus"]:
                    vatthu = ch_meta["vatthus"][v]
                    break

        illustrations = []
        for v in verses:
            cap = verse_captions[v]
            illustrations.append(
                {
                    "verse": v,
                    "file": f"dhp-{v:03d}.webp",
                    "caption": cap,
                    "alt": f"Illustration for Dhammapada verse {v}: {entry['title']} — {cap}",
                }
            )

        summary = make_summary(entry["title"], clean_paras)
        persons = detect_persons(" ".join(clean_paras), entry["title"], person_matchers)

        story_obj: dict = {
            "slug": slug,
            "chapterSlug": ch_meta["chapterSlug"],
            "chapterNumber": ch_meta["chapterNumber"],
            "storyIndex": running_story_index,
            "verses": verses,
            "paliVatthu": vatthu,
            "title": entry["title"],
            "summary": summary,
            "story": clean_paras,
            "illustrations": illustrations,
            "persons": persons,
        }

        by_chapter[ch].append(story_obj)

    # 4. Write chapter-02.json .. chapter-26.json and validate invariants
    out_dir = Path("src/data/dhp-stories")
    out_dir.mkdir(parents=True, exist_ok=True)
    art_dir = Path("public/dhp-art")

    total_stories = 0
    total_verses = 0
    legacy_chars = set("\u00e0\u00e2\u00e3\u00e5\u00fc\u00a4\u00a5\u00f5\u00f3\u00ef\u00eb\u00f2\ufb01\ufb02")

    for ch in range(2 if not include_ch1 else 1, 27):
        ch_meta = chapters_meta[ch]
        stories = by_chapter[ch]
        v_start, v_end = ch_meta["verseRange"]
        expected = list(range(v_start, v_end + 1))
        actual = sorted(v for s in stories for v in s["verses"])
        assert actual == expected, f"Chapter {ch} verse mismatch: expected {expected}, got {actual}"

        # Verify every artwork file exists
        for s in stories:
            for ill in s["illustrations"]:
                assert (art_dir / ill["file"]).exists(), f"Missing art file {ill['file']}"

        chapter_obj = {
            "chapterNumber": ch_meta["chapterNumber"],
            "chapterSlug": ch_meta["chapterSlug"],
            "paliTitle": ch_meta["paliTitle"],
            "englishTitle": ch_meta["englishTitle"],
            "verseStart": v_start,
            "verseEnd": v_end,
            "sourceCredit": SOURCE_CREDIT,
            "stories": stories,
        }

        serialized = json.dumps(chapter_obj, ensure_ascii=False, indent="\t") + "\n"
        bad_chars = [c for c in serialized if c in legacy_chars]
        assert not bad_chars, f"Chapter {ch} still contains legacy font chars: {set(bad_chars)}"

        out_path = out_dir / f"chapter-{ch:02d}.json"
        out_path.write_text(serialized, encoding="utf-8")
        total_stories += len(stories)
        total_verses += len(actual)
        print(
            f"  Wrote {out_path} ({ch_meta['chapterSlug']:10s}): "
            f"{len(stories):2d} stories, {len(actual):2d} verses ({v_start}–{v_end})"
        )

    print(f"Done! Generated {total_stories} stories covering {total_verses} verses across Chapters {1 if include_ch1 else 2}–26.")


def main() -> int:
    parser = argparse.ArgumentParser(description="Extract Dhammapada commentary stories into chapter JSON files.")
    parser.add_argument("--include-ch1", action="store_true", help="Also overwrite chapter-01.json")
    args = parser.parse_args()
    extract_all(include_ch1=args.include_ch1)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
