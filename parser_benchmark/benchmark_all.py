
import pymupdf
import requests
import time
import csv
import xml.etree.ElementTree as ET
from pathlib import Path
from docling.document_converter import DocumentConverter

folder = Path("parser_benchmark")
papers = ["sample.pdf", "bert.pdf", "resnet.pdf"]

# Initialize Docling once
converter = DocumentConverter()

results = []

for paper in papers:

    path = folder / paper
    name = path.stem

    print("\nTesting:", paper)

    # 1. PyMuPDF
    start = time.perf_counter()

    with pymupdf.open(path) as doc:
        text = ""
        tables = 0
        pages = len(doc)

        for page in doc:
            text += page.get_text()
            tables += len(page.find_tables().tables)

    (folder / f"{name}_pymupdf.txt").write_text(
        text, encoding="utf-8"
    )

    elapsed = round(time.perf_counter() - start, 3)

    results.append([paper, "PyMuPDF", pages,
                    elapsed, tables, "Not tested", "Not tested"])

    print("PyMuPDF:", elapsed, "seconds")

    # 2. Docling
    start = time.perf_counter()

    result = converter.convert(path)
    text = result.document.export_to_markdown()
    tables = len(result.document.tables)

    (folder / f"{name}_docling.md").write_text(
        text, encoding="utf-8"
    )

    elapsed = round(time.perf_counter() - start, 3)

    results.append([paper, "Docling", pages,
                    elapsed, tables, "Not tested", "Not tested"])

    print("Docling:", elapsed, "seconds")

    # 3. GROBID
    start = time.perf_counter()

    with open(path, "rb") as pdf:
        response = requests.post(
            "http://localhost:8070/api/processFulltextDocument",
            files={"input": pdf},
            timeout=600
        )

    response.raise_for_status()

    (folder / f"{name}_grobid.xml").write_bytes(
        response.content
    )

    root = ET.fromstring(response.content)
    ns = {"t": "http://www.tei-c.org/ns/1.0"}

    tables = len(root.findall(
        ".//t:figure[@type='table']", ns))

    references = len(root.findall(
        ".//t:listBibl/t:biblStruct", ns))

    citations = len(root.findall(
        ".//t:ref[@type='bibr']", ns))

    elapsed = round(time.perf_counter() - start, 3)

    results.append([paper, "GROBID", pages,
                    elapsed, tables, references, citations])

    print("GROBID:", elapsed, "seconds")

    # Save benchmark results after each paper
    with open(folder / "benchmark_results.csv",
              "w", newline="", encoding="utf-8") as f:

        writer = csv.writer(f)

        writer.writerow([
            "Paper", "Parser", "Pages", "Time_seconds",
            "Tables", "References", "Inline_citations"
        ])

        writer.writerows(results)

print("\nBenchmark completed!")
