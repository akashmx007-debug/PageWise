# list_models.py
import os
import requests
from dotenv import load_dotenv

load_dotenv()

resp = requests.get(
    "https://generativelanguage.googleapis.com/v1beta/models",
    params={"key": os.getenv("GOOGLE_API_KEY")},
    timeout=30,
)
resp.raise_for_status()

for m in resp.json().get("models", []):
    if "generateContent" in m.get("supportedGenerationMethods", []):
        print(m["name"])