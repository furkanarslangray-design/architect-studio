import subprocess
import urllib.request

URL = "https://paste.c-net.org/PartingTunes"
SIZE = 50041

with urllib.request.urlopen(URL, timeout=90) as response:
    data = response.read()
assert len(data) == SIZE, len(data)
with open("/tmp/night-d.patch", "wb") as handle:
    handle.write(data)

subprocess.run(["git", "apply", "--index", "/tmp/night-d.patch"], check=True)
subprocess.run(["git", "config", "user.name", "Freebuff"], check=True)
subprocess.run(["git", "config", "user.email", "noreply@freebuff.com"], check=True)
subprocess.run(["git", "rm", "-qf", ".github/workflows/night-d.yml", ".github/night-d.py"], check=True)

message = """feat(app): sync the canvas with the code and report drift

Add a pure core comparison (compareCanvasWithCode) and merge
(applyCodeToCanvas) that pairs nodes by id then by kind+name, ignores
layout props, and never deletes a hand-drawn node. A new
POST /api/projects/{id}/drift endpoint scans the repository with the
reverse engine and returns the drift report plus the merged state without
writing; the canvas page shows the counts and list, and saves the merge
only after the user presses apply, through the same writeCanvas() and 409
path as the chat proposal.

Docs list the endpoint. Tests cover the three drift buckets, name
pairing, layout exemption, delete-free merge, the endpoint and the page
flow.
"""
subprocess.run(["git", "commit", "-m", message], check=True)
subprocess.run(["git", "push", "origin", "HEAD:night-d"], check=True)
print("night D patch applied")
