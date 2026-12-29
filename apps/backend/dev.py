import subprocess
import sys
from urllib.parse import urlsplit
from pathlib import Path

import uvicorn

from settings import get_settings


ROOT_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = Path(__file__).resolve().parent


def main() -> None:
    settings = get_settings()
    if not settings.database_url:
        raise SystemExit("DATABASE_URL is required. Start local PostgreSQL and configure the root .env first.")
    database_host = urlsplit(settings.database_url).hostname
    if database_host not in {"localhost", "127.0.0.1", "::1"}:
        raise SystemExit(
            "Refusing to run development migrations against a non-local PostgreSQL server. "
            "Point DATABASE_URL at local PostgreSQL; run production migrations separately after a backup."
        )

    subprocess.run(
        [sys.executable, "-m", "alembic", "-c", "apps/backend/alembic.ini", "upgrade", "head"],
        cwd=ROOT_DIR,
        check=True,
    )
    if "--migrate-only" in sys.argv:
        return
    uvicorn.run(
        "main:app",
        app_dir=str(BACKEND_DIR),
        host="0.0.0.0",
        port=4000,
        reload=True,
        reload_dirs=[str(BACKEND_DIR)],
    )


if __name__ == "__main__":
    main()
