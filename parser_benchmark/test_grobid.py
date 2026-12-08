
import requests
import time
import xml.etree.ElementTree as ET

# GROBID API address
url = "http://localhost:8070/api/processFulltextDocument"

# Start measuring execution time
start = time.perf_counter()

# Send the PDF to GROBID
with open("parser_benchmark/sample.pdf", "rb") as pdf:
    response = requests.post(url, files={"input": pdf}, timeout=300)

# Check whether extraction was successful
if response.status_code == 200:

    # Save extracted XML
    with open("parser_benchmark/grobid_output.xml", "w", encoding="utf-8") as f:
        f.write(response.text)

    end = time.perf_counter()

    # Read the structured XML
    root = ET.fromstring(response.content)
    ns = {"tei": "http://www.tei-c.org/ns/1.0"}

    references = root.findall(".//tei:listBibl/tei:biblStruct", ns)
    tables = root.findall(".//tei:figure[@type='table']", ns)
    citations = root.findall(".//tei:ref[@type='bibr']", ns)

    print("Execution time:", round(end-start, 3), "seconds")
    print("References detected:", len(references))
    print("Tables detected:", len(tables))
    print("Inline citations detected:", len(citations))
    print("Extraction successful!")

else:
    print("Error:", response.status_code)
