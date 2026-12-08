# check_pdf2.py
import re
from ingest import load_pdf, split_into_chunks

pages = load_pdf("data/Cisco_Software_Engineer.pdf")
text = "\n".join(p.page_content for p in pages)

# 1) the full extracted text, to read in the editor
with open("extracted.txt", "w", encoding="utf-8") as f:
    f.write(text)

# 2) exactly how the text is split into chunks
chunks = split_into_chunks(pages)
with open("chunks.txt", "w", encoding="utf-8") as f:
    for i, c in enumerate(chunks, start=1):
        f.write(f"===== CHUNK {i} ({len(c.page_content)} chars) =====\n{c.page_content}\n\n")

print(f"Characters: {len(text)} | Chunks: {len(chunks)}")

# 3) every occurrence of 'project'
print("\nAll places where 'project' appears:")
for m in re.finditer("project", text, re.IGNORECASE):
    context = text[max(0, m.start() - 40): m.start() + 60].replace("\n", " | ")
    print(f"  at char {m.start()}: ...{context}...")