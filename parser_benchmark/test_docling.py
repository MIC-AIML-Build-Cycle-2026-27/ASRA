
from docling.document_converter import DocumentConverter
import time

# Start measuring time
start = time.perf_counter()

# Create the PDF converter
converter = DocumentConverter()

# Read the same research paper
result = converter.convert("parser_benchmark/sample.pdf")

# Convert extracted content into Markdown
text = result.document.export_to_markdown()

# Save the extracted content
with open("parser_benchmark/docling_output.md", "w", encoding="utf-8") as f:
    f.write(text)

# Display results
print("Execution time:", round(time.perf_counter() - start, 3), "seconds")
print("Total tables detected:", len(result.document.tables))
print("Extraction successful!")
