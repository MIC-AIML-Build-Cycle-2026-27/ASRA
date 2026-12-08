\# PDF Parser Benchmark – Week 1



\*\*Author:\*\* Lakshnaa

\*\*Project:\*\* ASRA – Autonomous Scientific Research Agent

\*\*Issue:\*\* #9

\*\*Date:\*\* December 8, 2026



\## 1. Objective



Evaluate PDF parsing tools for extracting structured information from scientific research papers to support ASRA's RAG pipeline and critic agent.



\## 2. Tools Evaluated



\- \*\*PyMuPDF:\*\* Lightweight PDF text and table extraction.

\- \*\*Docling:\*\* Document layout analysis, structured content and table extraction.

\- \*\*GROBID:\*\* Scientific document parsing, metadata extraction, bibliography and citation linking.



\## 3. Benchmark Dataset



| Research paper | Pages | Source |

|---|---:|---|

| Attention Is All You Need | 15 | arXiv:1706.03762 |

| BERT | 16 | arXiv:1810.04805 |

| Deep Residual Learning for Image Recognition | 12 | arXiv:1512.03385 |



\## 4. Methodology



All three parsers were evaluated locally on Windows using Python. GROBID 0.8.2 was deployed through Docker.



Evaluation criteria:



\- Execution time

\- Table detection

\- Table reconstruction quality

\- Structured section extraction

\- Metadata extraction

\- Bibliography extraction

\- Inline citation linking



Tool	Version

PyMuPDF	2.2

Docling	2.156.0

Requests	2.34.2

GROBID	0.8.2 (Docker image tag used)



Nine benchmark experiments were conducted using three parsers across three research papers.



\## 5. Benchmark Results



| Paper | Parser | Time (s) | Tables | References | Inline citations |

|---|---|---:|---:|---:|---:|

| Attention | PyMuPDF | 18.708 | 4 | NT | NT |

| Attention | Docling | 147.815 | 4 | NT | NT |

| Attention | GROBID | 6.221 | 4 | 41 | 58 |

| BERT | PyMuPDF | 19.702 | 7 | NT | NT |

| BERT | Docling | 89.090 | 8 | NT | NT |

| BERT | GROBID | 18.939 | 4 | 58 | 93 |

| ResNet | PyMuPDF | 18.134 | 14 | NT | NT |

| ResNet | Docling | 100.982 | 15 | NT | NT |

| ResNet | GROBID | 12.799 | 9 | 50 | 158 |



NT = Not tested.



\### Aggregate Results



| Metric | PyMuPDF | Docling | GROBID |

|---|---:|---:|---:|

| Average execution time (s) | 18.848 | 112.629 | 12.653 |

| Total tables detected | 25 | 27 | 17 |

| References detected | NT | NT | 149 |

| Inline citation elements | NT | NT | 309 |



\## 6. Qualitative Observations



\### PyMuPDF



\- Successfully extracted text from all three papers.

\- Detected 25 tables.

\- Manual inspection revealed merged or incorrectly separated table cells.

\- Suitable as a lightweight text extraction fallback.



\### Docling



\- Produced structured Markdown output.

\- Preserved document headings.

\- Detected the highest number of tables.

\- Reconstructed the inspected Attention paper table better than the other evaluated parsers.

\- Some mathematical superscript and subscript formatting was lost.

\- Required comparatively longer processing time.



\### GROBID



\- Produced structured TEI XML.

\- Extracted titles, author metadata, sections and bibliography entries.

\- Generated explicit citation-to-reference identifiers.

\- A sample citation target was verified against its corresponding XML bibliography entry.

\- Demonstrated incomplete table reconstruction in the inspected table.



\## 7. Proposed Parser Stack



A hybrid parser architecture is recommended, subject to team approval.



| Component | Responsibility |

|---|---|

| GROBID | Primary parser for sections, paragraphs, metadata, citations and references |

| Docling | Supporting parser for structured tables and document layout |

| PyMuPDF | Fallback for basic text extraction |



The extracted information will be normalized into the ParsedPaperDocument JSON contract.



\## 8. Proposed Data Flow



PDF input → GROBID and Docling → Extraction and normalization → ParsedPaperDocument JSON → RAG pipeline and critic agent.



PyMuPDF will be considered as a fallback when primary text extraction fails.



\## 9. Limitations



\- Only three research papers were evaluated.

\- Execution times represent different parser workloads and initialization conditions.

\- Each parser-paper combination was measured once in the combined benchmark.

\- Table detection counts do not establish extraction accuracy.

\- Citation accuracy was not comprehensively evaluated.

\- Citation extraction was not tested for PyMuPDF and Docling.

\- Scanned PDFs and OCR performance were not evaluated.

\- Hybrid parser integration and cross-parser alignment remain untested.



\## 10. Conclusion



GROBID and Docling demonstrated complementary strengths in scientific document parsing and table reconstruction. A hybrid approach is proposed to support ASRA's structured information requirements.



Final adoption requires schema agreement with downstream module owners and further integration testing.

