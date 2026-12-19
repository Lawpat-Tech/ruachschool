"""Generate scenes of the Ruach voiceover with ai33pro (Mgbeke voice).
Usage: AI33PRO_API_KEY=... python3 ai33_tts.py 1 2 3   (scene numbers from docs/voiceover/scenes.json)"""
import json, sys, time, urllib.request, urllib.parse, uuid
from pathlib import Path
import os
KEY = os.environ.get("AI33PRO_API_KEY") or sys.exit("Set AI33PRO_API_KEY first")
API = "https://api.ai33.pro"
VOICE = "elevenlabs_nFgSXwDibkofNBwz11az"  # Mgbeke - Warm Nigerian Female Ads
DOCS = Path(__file__).resolve().parents[2] / "voiceover"

def req(url, data=None, headers=None):
    r = urllib.request.Request(url, data=data, headers={"xi-api-key": KEY, **(headers or {})})
    with urllib.request.urlopen(r, timeout=120) as f: return f.read()

def tts(text, out):
    b = uuid.uuid4().hex
    body = b"".join(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in {"text": text, "voice_id": VOICE, "speed": "1.0"}.items()) + f"--{b}--\r\n".encode()
    job = json.loads(req(f"{API}/v3/text-to-speech", body, {"Content-Type": f"multipart/form-data; boundary={b}"}))
    if not job.get("success"): sys.exit(f"refused: {job}")
    tid = job["task_id"]
    for _ in range(200):
        t = json.loads(req(f"{API}/v1/task/{tid}"))
        if t.get("status") == "done":
            url = t["metadata"]["audio_url"]
            import subprocess
            subprocess.run(["curl", "-sfL", "-A", "Mozilla/5.0", "-o", str(out), url], check=True)
            return t.get("credit_cost")
        if t.get("status") == "error": sys.exit(f"error: {t.get('error_message')}")
        time.sleep(3)
    sys.exit("timed out")

scenes = json.loads((DOCS / "scenes.json").read_text())
for n in map(int, sys.argv[1:]):
    sc = scenes[n - 1]
    out = DOCS / f"scene{n:02d}.mp3"
    cost = tts(sc["text"], out)
    print(f"scene {n} ({sc['title']}): {out.name}, credits {cost}")
print("credits left:", json.loads(req(f"{API}/v1/credits")).get("credits"))
