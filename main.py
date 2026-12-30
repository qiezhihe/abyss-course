"""Run this file in PyCharm after npm ci. Ctrl+C stops both local services."""
import argparse
from pathlib import Path
import shutil
import socket
import subprocess
import time
import urllib.request
import webbrowser

ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="verify startup and exit")
    opts = parser.parse_args()
    node = shutil.which("node")
    if not node or not (ROOT / "node_modules/vite/bin/vite.js").is_file():
        raise SystemExit("请安装 Node.js 24，在课程目录执行 npm ci。")
    subprocess.run([node, "node_modules/typescript/bin/tsc", "-p", "engine"], cwd=ROOT, check=True)
    for port in (5188, 8787):
        with socket.socket() as sock:
            if sock.connect_ex(("127.0.0.1", port)) == 0:
                raise SystemExit(f"端口 {port} 已占用，请先关闭上一次演示。")
    url = "http://127.0.0.1:5188/"
    jobs = []
    try:
        for args in (["--env-file-if-exists=.env", "backend/http.ts"],
                     ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", "5188", "--strictPort"]):
            jobs.append(subprocess.Popen([node, *args], cwd=ROOT))
        for _ in range(80):
            if any(job.poll() is not None for job in jobs):
                raise SystemExit("启动失败，请查看上方日志。")
            try:
                with socket.create_connection(("127.0.0.1", 8787), timeout=0.4):
                    with urllib.request.urlopen(url, timeout=2) as response:
                        if "深渊酒馆" in response.read().decode():
                            break
            except OSError:
                pass
            time.sleep(0.2)
        else:
            raise SystemExit("本地服务未就绪。")
        print(url, flush=True)
        if not opts.check:
            webbrowser.open(url)
            while all(job.poll() is None for job in jobs):
                time.sleep(0.5)
    except KeyboardInterrupt:
        pass
    finally:
        for job in reversed(jobs):
            if job.poll() is None:
                job.terminate()
            job.wait()


if __name__ == "__main__":
    main()

