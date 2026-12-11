# Academic API benchmark

Use OpenAlex as the primary discovery source and arXiv as the fallback for
preprints. Keep Crossref as a fallback for DOI lookup. The benchmark measured
Crossref title search. Direct DOI lookup still needs validation.

The [benchmark scripts and raw results](../../research/api-benchmark/README.md)
cover 22 arXiv papers, three rounds and four lookup methods. All 264 calls returned
HTTP 200. The benchmark recorded no HTTP 429 responses or timeouts.

| Source and lookup | Median (s) | 95th percentile (s) | Recorded matches |
|---|---:|---:|---:|
| arXiv identifier | 0.09 | 0.49 | 66/66 |
| OpenAlex identifier | 0.93 | 1.97 | 66/66 |
| OpenAlex title | 1.56 | 2.96 | 66/66 |
| Crossref title | 4.24 | 6.79 | 39/66 |

The scripts pace requests with minimum intervals of 3.1 seconds for arXiv,
0.2 seconds for OpenAlex and 0.4 seconds for Crossref. Latency measures the
request and parsing after the pacing delay. Identifier lookups assume that a
successful result corresponds to the requested identifier. Title lookups
compare the top five results against the expected title.

## Metadata coverage

The schema check ran once per source and paper. Counts show how many matched
records populated each field with the expected type.

| Field | arXiv (22 matches) | OpenAlex (22 matches) | Crossref (13 matches) |
|---|---:|---:|---:|
| Paper ID, source, title, authors and year (each) | 22 | 22 | 13 |
| DOI | 8 | 22 | 13 |
| arXiv ID | 22 | 18 | 0 |
| Venue | 8 | 22 | 12 |
| Abstract | 22 | 21 | 2 |
| PDF URL | 22 | 17 | 2 |
| Code repository URL | 1 | 0 | 0 |
| Citation count | 0 | 22 | 13 |

Proposed for team review: permit missing values for `venue`, `abstract`, `pdf_url`,
`code_repo_url` and `citation_count` in `UnifiedPaperMetadata`. The code repository
URL was extracted from paper metadata text.

The benchmark used a small, mostly well-known preprint sample on a single machine.
Field checks measured presence and type. Semantic Scholar still needs evaluation
with working credentials.
