# API benchmark

Measures arXiv, OpenAlex and Crossref on one shared set of 22 papers: latency, refusals (HTTP 429) and which
metadata fields come back. Used to pick a primary and fallback source for ASRA.
See the [benchmark results and source recommendation](../../docs/decisions/academic-api-benchmark.md).

## Files

- `api_benchmark.py`: the script that produced the results
- `results/benchmark_raw.csv`: every call from the run (264 rows: 22 papers x 3 rounds x 4 service methods)
- `schema_check.py`: checks which discovery contract fields each API can populate
- `results/schema_check.csv`: field presence and type checks for each paper and source

## Reproduce

    python3 -m venv .venv && source .venv/bin/activate
    pip install requests
    export CROSSREF_MAILTO=you@email.com
    python api_benchmark.py --repeats 3
    python schema_check.py

Takes about 5 to 6 minutes (arXiv is paced at one request per 3.1 seconds). Writes `results/benchmark_raw.csv`
and prints a summary table. The schema check writes `results/schema_check.csv`.
Both commands overwrite their respective output files.

- `OPENALEX_API_KEY` is optional. Leave it unset unless you have a real key. The script tests it first and
  stops if OpenAlex rejects it (a wrong key makes every call fail with 401).
- Keys and the email are read from environment variables and are never written to any file.
- `--semantic-scholar` adds Semantic Scholar (needs a real key in `S2_API_KEY`). It is off by default.
- Results vary between runs (latency especially).

## CSV columns

`api` (arxiv, openalex, openalex_title, crossref), `paper` (arXiv identifier), `repeat`, `status` (HTTP code or
error name), `seconds`, `matched` (right paper returned), seven field columns (`title`, `abstract`, `authors`,
`year`, `doi`, `citation_count`, `references`: True or False), `rate_headers`, and `note` (HTTP status
or exception type when a call failed).

## Limits of this benchmark

- 22 papers, mostly famous, all on arXiv; one machine, one run; no API keys.
- Title matches need 0.9 similarity (the closest of the top 5 results).
