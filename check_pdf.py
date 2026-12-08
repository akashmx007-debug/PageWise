# check_pdf.py
from ingest import load_pdf

pages = load_pdf("data/Cisco_Software_Engineer.pdf")
text = "\n".join(p.page_content for p in pages)
print("Pages:", len(pages), "| Characters:", len(text))

i = text.lower().find("project")
if i == -1:
    print("\nNO 'project' FOUND IN THE EXTRACTED TEXT -> extraction problem")
else:
    print("\n--- Text around the first 'project' ---")
    print(text[max(0, i - 200): i + 900])