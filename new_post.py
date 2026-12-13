#!/usr/bin/env python3
"""Create today's blog post:  python3 new_post.py "My title" "One-line summary"
Makes posts/<date>-<slug>.md (write your post there in Markdown) and adds it to posts/index.json."""
import json, re, sys, datetime, pathlib
if len(sys.argv) < 2: sys.exit('usage: python3 new_post.py "Title" ["Summary"]')
title = sys.argv[1]; summary = sys.argv[2] if len(sys.argv) > 2 else ""
today = datetime.date.today().isoformat()
slug = today + "-" + re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
root = pathlib.Path(__file__).parent / "posts"; root.mkdir(exist_ok=True)
idx = root / "index.json"; data = json.loads(idx.read_text() or "[]")
if any(p["slug"] == slug for p in data): sys.exit("That post already exists: " + slug)
data.insert(0, {"slug": slug, "title": title, "date": today, "summary": summary})
idx.write_text(json.dumps(data, indent=2) + "\n")
(root / (slug + ".md")).write_text("Write your post here.\n")
print("Created posts/" + slug + ".md  - edit it, then git add, commit and push.")
