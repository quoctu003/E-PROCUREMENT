"""
Single-command launcher for VietProcure B2B E-Procurement Prototype.
- Automatically picks port 8000 (or next free port 8001..8020 if busy).
- Serves both Backend FastAPI and prebuilt React Frontend on ONE URL.
- Automatically opens the default browser once the server is listening.
"""
import os
import socket
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path

import uvicorn

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


def find_available_port(preferred: int = 8000, max_tries: int = 20) -> int:
    for port in range(preferred, preferred + max_tries):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    return preferred


def open_browser_when_ready(url: str) -> None:
    health_url = f"{url}/api/health"
    for _ in range(40):
        time.sleep(0.3)
        try:
            with urllib.request.urlopen(health_url, timeout=1) as resp:
                if resp.status == 200:
                    webbrowser.open(url)
                    return
        except Exception:
            pass


def main() -> None:
    preferred_port = int(os.getenv("PORT", "8000"))
    no_browser = os.getenv("NO_BROWSER", "0") == "1"
    port = find_available_port(preferred_port)
    url = f"http://127.0.0.1:{port}"

    print("=" * 68)
    print("  VIETPROCURE B2B — HE THONG E-PROCUREMENT DOANH NGHIEP")
    print("=" * 68)
    print(f"  Dia chi Website : {url}")
    print(f"  Tai lieu API    : {url}/docs")
    print("-" * 68)
    print("  Tai khoan Quan tri (Admin) mac dinh:")
    print("    Email         : admin@eprocure.vn")
    print("    Mat khau      : Admin@123")
    print("  (Doanh nghiep Buyer & Supplier tu dang ky tren website va cho Admin duyet)")
    print("-" * 68)
    print("  Giu cua so nay mo khi su dung. Nhan Ctrl + C de dung chuong trinh.")
    print("=" * 68)

    if not no_browser:
        threading.Thread(target=open_browser_when_ready, args=(url,), daemon=True).start()

    uvicorn.run("app.main:app", host="127.0.0.1", port=port, reload=False, log_level="info")


if __name__ == "__main__":
    main()
