
import pymupdf
import time

# Start measuring execution time
start = time.perf_counter()

# Open the PDF
doc = pymupdf.open("parser_benchmark/sample.pdf")

# Save extracted text in a file
with open("parser_benchmark/pymupdf_output.txt", "w", encoding="utf-8") as f:
    for page in doc:
        f.write(page.get_text())
        f.write("\n\n")

print("Total pages:", len(doc))
doc.close()

# Calculate execution time
end = time.perf_counter()

print("Execution time:", round(end - start, 3), "seconds")
print("Text extraction successful!")

# Test table extraction
doc = pymupdf.open("parser_benchmark/sample.pdf")

total_tables = 0

for page in doc:
    tables = page.find_tables()

    for table in tables.tables:
        total_tables += 1
        print("Page:", page.number + 1)
        print(table.extract())

print("Total tables detected:", total_tables)

doc.close()
