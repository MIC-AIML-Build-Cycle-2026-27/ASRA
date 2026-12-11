#!/usr/bin/env python3
"""Benchmark scholarly APIs (arXiv, OpenAlex, Crossref; optionally Semantic Scholar).

Every service is called on the same papers, at its documented rate. Per call it records
the HTTP status (429 = rate limited), latency, whether the right paper came back, and
which metadata fields were filled. Keys are read from environment variables, never stored.

    pip install requests
    export CROSSREF_MAILTO=you@email.com
    export OPENALEX_API_KEY=...        # optional; leave unset unless you have a real key
    python3 api_benchmark.py --repeats 3
"""
import argparse
import csv
import difflib
import os
import statistics
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

import requests

# (arXiv identifier, title). 22 distinct papers from machine learning, physics, astronomy,
# quantum computing, mathematics, statistics, economics and computer systems.
SAMPLE = [
    ("1706.03762", "Attention Is All You Need"),
    ("1810.04805", "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding"),
    ("1512.03385", "Deep Residual Learning for Image Recognition"),
    ("1412.6980", "Adam: A Method for Stochastic Optimization"),
    ("1406.2661", "Generative Adversarial Networks"),
    ("2005.14165", "Language Models are Few-Shot Learners"),
    ("1301.3781", "Efficient Estimation of Word Representations in Vector Space"),
    ("1409.1556", "Very Deep Convolutional Networks for Large-Scale Image Recognition"),
    ("2010.11929", "An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale"),
    ("1502.03167", "Batch Normalization: Accelerating Deep Network Training by Reducing Internal Covariate Shift"),
    ("1602.03837", "Observation of Gravitational Waves from a Binary Black Hole Merger"),
    ("1207.7214", "Observation of a new particle in the search for the Standard Model Higgs boson with the ATLAS detector at the LHC"),
    ("1906.11238", "First M87 Event Horizon Telescope Results. I. The Shadow of the Supermassive Black Hole"),
    ("1807.06209", "Planck 2018 results. VI. Cosmological parameters"),
    ("hep-th/9711200", "The Large N Limit of Superconformal Field Theories and Supergravity"),
    ("1910.11333", "Quantum supremacy using a programmable superconducting processor"),
    ("quant-ph/9508027", "Polynomial-Time Algorithms for Prime Factorization and Discrete Logarithms on a Quantum Computer"),
    ("math/0211159", "The entropy formula for the Ricci flow and its geometric applications"),
    ("cond-mat/9910332", "Emergence of Scaling in Random Networks"),
    ("1406.5823", "Fitting Linear Mixed-Effects Models using lme4"),
    ("1608.00060", "Double/Debiased Machine Learning for Treatment and Causal Parameters"),
    ("1712.01208", "The Case for Learned Index Structures"),
]

FIELDS = ["title", "abstract", "authors", "year", "doi", "citation_count", "references"]
# Minimum seconds between calls to one host (documented limit plus a small margin).
GAP = {"arxiv": 3.1, "openalex": 0.2, "crossref": 0.4, "semantic_scholar": 1.1}
ATOM = {"a": "http://www.w3.org/2005/Atom", "x": "http://arxiv.org/schemas/atom"}
_last = {}


def throttle(host):
    wait = GAP[host] - (time.monotonic() - _last.get(host, 0))
    if wait > 0:
        time.sleep(wait)
    _last[host] = time.monotonic()


def norm(s):
    return "".join(c for c in (s or "").lower() if c.isalnum())


def empty():
    return {f: False for f in FIELDS}


def best_match(items, get_title, title, threshold=0.9):
    """Result whose title is closest to `title` (similarity >= threshold), else None."""
    best, best_score = None, 0.0
    for it in items:
        score = difflib.SequenceMatcher(None, norm(get_title(it)), norm(title)).ratio()
        if score > best_score:
            best, best_score = it, score
    return best if best_score >= threshold else None


def p95(values):
    values = sorted(values)
    return values[min(len(values) - 1, int(0.95 * len(values)))]


# ---- field mappers: which of the seven fields are filled in one result ----

def openalex_fields(j):
    return {"title": bool(j.get("title")), "abstract": bool(j.get("abstract_inverted_index")),
            "authors": bool(j.get("authorships")), "year": bool(j.get("publication_year")),
            "doi": bool(j.get("doi")), "citation_count": j.get("cited_by_count") is not None,
            "references": j.get("referenced_works_count") is not None}


def crossref_fields(it):
    year = ((it.get("issued") or {}).get("date-parts") or [[None]])[0][0]
    return {"title": bool(it.get("title")), "abstract": bool(it.get("abstract")),
            "authors": bool(it.get("author")), "year": bool(year), "doi": bool(it.get("DOI")),
            "citation_count": "is-referenced-by-count" in it, "references": bool(it.get("reference"))}


def s2_fields(j):
    return {"title": bool(j.get("title")), "abstract": bool(j.get("abstract")),
            "authors": bool(j.get("authors")), "year": bool(j.get("year")),
            "doi": bool((j.get("externalIds") or {}).get("DOI")),
            "citation_count": j.get("citationCount") is not None,
            "references": j.get("referenceCount") is not None}


# ---- one function per service and method: (aid, title) -> (response, fields, matched) ----

def arxiv_id(aid, title):
    r = requests.get("https://export.arxiv.org/api/query", params={"id_list": aid}, timeout=30)
    f, matched = empty(), False
    if r.ok:
        e = ET.fromstring(r.text).find("a:entry", ATOM)
        if e is not None and e.findtext("a:title", "", ATOM).strip().lower() != "error":
            matched = True
            f.update(title=True, abstract=bool(e.findtext("a:summary", "", ATOM).strip()),
                     authors=bool(e.findall("a:author", ATOM)),
                     year=bool(e.findtext("a:published", "", ATOM)),
                     doi=e.find("x:doi", ATOM) is not None)
    return r, f, matched


def openalex_id(aid, title):
    r = requests.get(f"https://api.openalex.org/works/doi:10.48550/arXiv.{aid}",
                     params=openalex_params(), timeout=30)
    return (r, openalex_fields(r.json()), True) if r.ok else (r, empty(), False)


def openalex_title(aid, title):
    r = requests.get("https://api.openalex.org/works",
                     params={**openalex_params(), "search": title, "per_page": 5}, timeout=30)
    j = best_match(r.json().get("results", []), lambda w: w.get("title") or "", title) if r.ok else None
    return (r, openalex_fields(j), True) if j else (r, empty(), False)


def crossref_title(aid, title):
    params = {"query.bibliographic": title, "rows": 5}
    if os.getenv("CROSSREF_MAILTO"):
        params["mailto"] = os.environ["CROSSREF_MAILTO"]
    r = requests.get("https://api.crossref.org/works", params=params, timeout=30)
    it = None
    if r.ok:
        it = best_match(r.json().get("message", {}).get("items", []),
                        lambda x: (x.get("title") or [""])[0], title)
    return (r, crossref_fields(it), True) if it else (r, empty(), False)


def semantic_scholar_id(aid, title):
    headers = {"x-api-key": os.environ["S2_API_KEY"]} if os.getenv("S2_API_KEY") else {}
    r = requests.get(f"https://api.semanticscholar.org/graph/v1/paper/ARXIV:{aid}", headers=headers,
                     params={"fields": "title,abstract,year,authors,externalIds,citationCount,referenceCount"},
                     timeout=30)
    return (r, s2_fields(r.json()), True) if r.ok else (r, empty(), False)


def openalex_params():
    return {"api_key": os.environ["OPENALEX_API_KEY"]} if os.getenv("OPENALEX_API_KEY") else {}


# name -> (host used for pacing, function)
SERVICES = {"arxiv": ("arxiv", arxiv_id), "openalex": ("openalex", openalex_id),
            "openalex_title": ("openalex", openalex_title), "crossref": ("crossref", crossref_title),
            "semantic_scholar": ("semantic_scholar", semantic_scholar_id)}
DEFAULT_SERVICES = ["arxiv", "openalex", "openalex_title", "crossref"]


def check_keys(names):
    """Stop early when a key is set but rejected (a wrong key is worse than no key)."""
    for var in ("OPENALEX_API_KEY", "S2_API_KEY", "CROSSREF_MAILTO"):
        print(f"{var}: {'set' if os.getenv(var) else 'NOT SET'}")
    if os.getenv("OPENALEX_API_KEY") and "openalex" in names:
        status = requests.get("https://api.openalex.org/works/doi:10.48550/arXiv.1706.03762",
                              params=openalex_params(), timeout=30).status_code
        print(f"OpenAlex key test: HTTP {status}")
        if status != 200:
            sys.exit("OpenAlex key rejected. Fix it or run `unset OPENALEX_API_KEY`.")


def summarise(rows, names):
    print("\nSUMMARY (field counts are over successful calls that returned the right paper)")
    print(f"{'service':17}{'calls':>6}{'ok':>5}{'429':>5}{'median_s':>10}{'p95_s':>8}{'right':>7}  fields")
    for name in names:
        rs = [r for r in rows if r["api"] == name]
        ok = [r for r in rs if r["status"] == 200]
        good = [r for r in ok if r["matched"]]
        lat = [r["seconds"] for r in ok] or [float("nan")]
        cov = " ".join(f"{f[:5]}={sum(r[f] for r in good)}/{len(good)}" for f in FIELDS)
        print(f"{name:17}{len(rs):6}{len(ok):5}{sum(r['status'] == 429 for r in rs):5}"
              f"{statistics.median(lat):10.2f}{p95(lat):8.2f}{len(good):7}  {cov}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--repeats", type=int, default=3)
    ap.add_argument("--out", default=str(Path(__file__).parent / "results" / "benchmark_raw.csv"))
    ap.add_argument("--semantic-scholar", action="store_true", help="also test Semantic Scholar (needs a real key)")
    args = ap.parse_args()
    if args.repeats < 1:
        ap.error("--repeats must be at least 1")
    names = DEFAULT_SERVICES + (["semantic_scholar"] if args.semantic_scholar else [])
    check_keys(names)

    rows = []
    for rep in range(args.repeats):
        for aid, title in SAMPLE:
            for name in names:
                host, fn = SERVICES[name]
                throttle(host)
                t0 = time.perf_counter()
                try:
                    r, f, matched = fn(aid, title)
                    status = r.status_code
                    hdrs = {k: v for k, v in r.headers.items()
                            if "ratelimit" in k.lower() or "rate-limit" in k.lower() or k.lower() == "retry-after"}
                    note = "" if r.ok else f"HTTP {status}"
                except Exception as exc:  # timeout, bad XML, network error
                    status = type(exc).__name__
                    f, matched, hdrs, note = empty(), False, {}, status
                secs = round(time.perf_counter() - t0, 3)
                rows.append({"api": name, "paper": aid, "repeat": rep, "status": status, "seconds": secs,
                             "matched": matched, **f, "rate_headers": str(hdrs), "note": note})
                print(f"{name:17} {aid:17} {status!s:>6} {secs:6.2f}s")

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    with open(out, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    summarise(rows, names)
    print(f"\nRaw rows saved to {out}")


if __name__ == "__main__":
    main()
