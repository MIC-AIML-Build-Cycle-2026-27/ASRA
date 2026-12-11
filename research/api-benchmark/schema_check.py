"""Check which UnifiedPaperMetadata fields (docs/contracts/api-contract.md, section 4.1) each source can fill.

Fetches the same 22 papers as api_benchmark.py from arXiv, OpenAlex and Crossref, converts each reply into
the schema's fields, and counts how many papers fill each field (and with the right type).

    python3 schema_check.py        # writes results/schema_check.csv and prints a summary
"""
import csv
import os
import re
import xml.etree.ElementTree as ET
from pathlib import Path

import requests

from api_benchmark import ATOM, SAMPLE, best_match, openalex_params, throttle

SCHEMA = ["paper_id", "doi", "arxiv_id", "source", "title", "authors", "year", "venue",
          "abstract", "pdf_url", "code_repo_url", "citation_count"]
TYPES = {"authors": list, "year": int, "citation_count": int}  # every other field is a string
CODE_LINK = re.compile(r"https?://(?:www\.)?(?:github\.com|gitlab\.com|huggingface\.co)/[\w.\-]+/[\w.\-]+", re.IGNORECASE)
ARXIV_DOI = re.compile(r"10\.48550/arxiv\.(\d{4}\.\d{4,5})", re.IGNORECASE)
ARXIV_URL = re.compile(r"arxiv\.org/(?:abs|pdf)/(\d{4}\.\d{4,5})", re.IGNORECASE)


def blank(source):
    return {**{f: None for f in SCHEMA}, "source": source}


def code_link(*texts):
    m = CODE_LINK.search(" ".join(t for t in texts if t))
    return m.group(0).rstrip(".,;)") if m else None


def from_arxiv(xml_text, aid):
    e = ET.fromstring(xml_text).find("a:entry", ATOM)
    if e is None or e.findtext("a:title", "", ATOM).strip().lower() == "error":
        return None
    m = blank("arxiv")
    summary = " ".join(e.findtext("a:summary", "", ATOM).split())
    published = e.findtext("a:published", "", ATOM)
    pdf = [link.get("href") for link in e.findall("a:link", ATOM) if link.get("title") == "pdf"]
    m.update(paper_id=f"arxiv:{aid}", arxiv_id=aid, title=" ".join(e.findtext("a:title", "", ATOM).split()),
             authors=[a.findtext("a:name", "", ATOM) for a in e.findall("a:author", ATOM)],
             year=int(published[:4]) if published[:4].isdigit() else None, abstract=summary or None,
             doi=e.findtext("x:doi", None, ATOM), venue=e.findtext("x:journal_ref", None, ATOM),
             pdf_url=pdf[0] if pdf else None,
             code_repo_url=code_link(summary, e.findtext("x:comment", "", ATOM)))
    return m


def abstract_from_inverted(index):
    slots = {p: w for w, ps in (index or {}).items() for p in ps}
    return " ".join(slots[i] for i in sorted(slots)) or None


def from_openalex(w):
    m = blank("openalex")
    loc = w.get("primary_location") or {}
    best = w.get("best_oa_location") or {}
    texts = [w.get("doi") or ""] + [x for lo in w.get("locations") or [] for x in
                                    (lo.get("landing_page_url") or "", lo.get("pdf_url") or "")]
    arxiv = next((r.search(t).group(1) for t in texts for r in (ARXIV_DOI, ARXIV_URL) if r.search(t)), None)
    abstract = abstract_from_inverted(w.get("abstract_inverted_index"))
    m.update(paper_id="openalex:" + w["id"].rsplit("/", 1)[-1], doi=w.get("doi"), arxiv_id=arxiv,
             title=w.get("title"), authors=[a["author"]["display_name"] for a in w.get("authorships") or []],
             year=w.get("publication_year"), venue=(loc.get("source") or {}).get("display_name"),
             abstract=abstract, pdf_url=best.get("pdf_url") or loc.get("pdf_url"),
             code_repo_url=code_link(abstract), citation_count=w.get("cited_by_count"))
    return m


def from_crossref(it):
    m = blank("crossref")
    year = ((it.get("issued") or {}).get("date-parts") or [[None]])[0][0]
    abstract = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", it.get("abstract") or "")).strip() or None
    pdfs = [x.get("URL") for x in it.get("link") or [] if x.get("content-type") == "application/pdf"]
    m.update(paper_id="doi:" + it["DOI"], doi=it.get("DOI"), title=(it.get("title") or [None])[0],
             authors=[f"{a.get('given', '')} {a.get('family', a.get('name', ''))}".strip() for a in it.get("author") or []],
             year=year, venue=(it.get("container-title") or [None])[0], abstract=abstract,
             pdf_url=pdfs[0] if pdfs else None, code_repo_url=code_link(abstract),
             citation_count=it.get("is-referenced-by-count"))
    return m


def fetch(source, aid, title):
    throttle(source)
    if source == "arxiv":
        r = requests.get("https://export.arxiv.org/api/query", params={"id_list": aid}, timeout=30)
        return from_arxiv(r.text, aid) if r.ok else None
    if source == "openalex":
        r = requests.get(f"https://api.openalex.org/works/doi:10.48550/arXiv.{aid}",
                         params=openalex_params(), timeout=30)
        return from_openalex(r.json()) if r.ok else None
    params = {"query.bibliographic": title, "rows": 5}
    if os.getenv("CROSSREF_MAILTO"):
        params["mailto"] = os.environ["CROSSREF_MAILTO"]
    r = requests.get("https://api.crossref.org/works", params=params, timeout=30)
    it = best_match(r.json()["message"]["items"], lambda x: (x.get("title") or [""])[0], title) if r.ok else None
    return from_crossref(it) if it else None


def filled(field, value):
    return value not in (None, "", [])


def type_ok(field, value):
    return isinstance(value, TYPES.get(field, str)) and (field != "authors" or all(isinstance(a, str) for a in value))


def main():
    sources = ["arxiv", "openalex", "crossref"]
    rows = []
    for aid, title in SAMPLE:
        for s in sources:
            try:
                meta = fetch(s, aid, title)
            except Exception as exc:  # noqa: BLE001 - network error or bad XML
                print(f"{s} {aid}: {type(exc).__name__}")
                meta = None
            rows.append({"service": s, "paper": aid, "found": meta is not None,
                         **{f: meta is not None and filled(f, meta[f]) for f in SCHEMA},
                         **{f + "_type_ok": meta is not None and filled(f, meta[f]) and type_ok(f, meta[f]) for f in SCHEMA}})
            print(f"{s:9} {aid:17} {'found' if meta else 'NOT FOUND'}")
    out = Path(__file__).parent / "results" / "schema_check.csv"
    out.parent.mkdir(parents=True, exist_ok=True)
    with open(out, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    print("\nPapers found: " + ", ".join(f"{s}={sum(r['found'] for r in rows if r['service'] == s)}/{len(SAMPLE)}" for s in sources))
    print("Fields filled / papers found, and wrong-type count:")
    print(f"{'field':16}" + "".join(f"{s:>14}" for s in sources))
    for f in SCHEMA:
        cells = []
        for s in sources:
            rs = [r for r in rows if r["service"] == s and r["found"]]
            n, ok = sum(r[f] for r in rs), sum(r[f + "_type_ok"] for r in rs)
            cells.append(f"{n}/{len(rs)}" + ("" if n == ok else f" ({n - ok} bad)"))
        print(f"{f:16}" + "".join(f"{c:>14}" for c in cells))
    print(f"\nRaw rows saved to {out}")


if __name__ == "__main__":
    main()
