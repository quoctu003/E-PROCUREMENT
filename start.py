"""
Lệnh khởi chạy chuẩn cho VietProcure (dùng trong VS Code Terminal hoặc Ctrl+Shift+B).
Cách chạy:
    python start.py

Tự động xử lý cho máy mới tải về:
1. Kiểm tra / tạo mới môi trường ảo Python (backend/.venv) nếu chưa có hoặc lỗi đường dẫn.
2. Cài đặt thư viện trong backend/requirements.txt (chỉ chạy 1 lần đầu tiên).
3. Nếu thiếu bản build giao diện (frontend/dist) và máy có npm, tự động build Frontend.
4. Khởi động server (Backend API + Giao diện Web trên 1 cổng) và tự mở trình duyệt.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = ROOT_DIR / "backend"
FRONTEND_DIR = ROOT_DIR / "frontend"
VENV_DIR = BACKEND_DIR / ".venv"
REQUIREMENTS_FILE = BACKEND_DIR / "requirements.txt"
RUN_SERVER_FILE = BACKEND_DIR / "run_server.py"

IS_WINDOWS = os.name == "nt"
VENV_PYTHON = VENV_DIR / ("Scripts/python.exe" if IS_WINDOWS else "bin/python")
DEPS_CHECK_CODE = (
    "import fastapi, uvicorn, sqlalchemy, pydantic, email_validator, jwt, bcrypt, multipart"
)


def run_cmd(cmd: list[str], cwd: Path) -> None:
    result = subprocess.run(cmd, cwd=str(cwd))
    if result.returncode != 0:
        sys.exit(result.returncode)


def ensure_venv() -> Path:
    # Nếu .venv tồn tại nhưng bị lỗi do copy từ máy khác -> xóa tạo lại
    if VENV_DIR.exists():
        if not VENV_PYTHON.exists():
            print("[Thiết lập] Phát hiện backend/.venv không hợp lệ, đang tạo mới...")
            shutil.rmtree(VENV_DIR, ignore_errors=True)
        else:
            check = subprocess.run(
                [str(VENV_PYTHON), "-c", "import sys"],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            if check.returncode != 0:
                print("[Thiết lập] Phát hiện backend/.venv từ máy khác, đang tạo mới cho máy này...")
                shutil.rmtree(VENV_DIR, ignore_errors=True)

    if not VENV_PYTHON.exists():
        print("[1/3] Lần chạy đầu tiên: Đang tạo môi trường ảo Python (backend/.venv)...")
        run_cmd([sys.executable, "-m", "venv", str(VENV_DIR)], cwd=BACKEND_DIR)

    return VENV_PYTHON


def ensure_backend_deps(venv_python: Path) -> None:
    check = subprocess.run(
        [str(venv_python), "-c", DEPS_CHECK_CODE],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    if check.returncode == 0:
        return

    print("[2/3] Đang cài đặt thư viện Backend (chỉ chạy 1 lần đầu tiên)...")
    run_cmd(
        [str(venv_python), "-m", "pip", "install", "--disable-pip-version-check", "-r", str(REQUIREMENTS_FILE)],
        cwd=BACKEND_DIR,
    )


def ensure_frontend_dist() -> None:
    index_html = FRONTEND_DIR / "dist" / "index.html"
    if index_html.exists():
        return

    npm_cmd = shutil.which("npm.cmd" if IS_WINDOWS else "npm") or shutil.which("npm")
    if not npm_cmd:
        print(
            "[Cảnh báo] Chưa có thư mục frontend/dist và máy chưa cài Node.js (npm).\n"
            "          Vui lòng cài Node.js rồi chạy: cd frontend && npm install && npm run build"
        )
        return

    if not (FRONTEND_DIR / "node_modules").exists():
        print("[Thiết lập] Đang cài thư viện Frontend (npm install)...")
        run_cmd([npm_cmd, "install"], cwd=FRONTEND_DIR)

    print("[Thiết lập] Đang build giao diện Frontend (npm run build)...")
    run_cmd([npm_cmd, "run", "build"], cwd=FRONTEND_DIR)


def main() -> None:
    if sys.version_info < (3, 9):
        print("[Lỗi] Cần Python 3.9 trở lên. Vui lòng tải tại https://www.python.org/downloads/")
        sys.exit(1)

    venv_python = ensure_venv()
    ensure_backend_deps(venv_python)
    ensure_frontend_dist()

    print("[3/3] Đang khởi động VietProcure...")
    try:
        proc = subprocess.run([str(venv_python), str(RUN_SERVER_FILE)], cwd=str(BACKEND_DIR))
        sys.exit(proc.returncode)
    except KeyboardInterrupt:
        print("\nĐã dừng VietProcure.")


if __name__ == "__main__":
    main()
