"""Pytest configuration ensuring clean imports and isolated per-test SQLite DB."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


@pytest.fixture()
def client(tmp_path: Path):
    """Provide an isolated FastAPI TestClient backed by a fresh temporary SQLite DB."""
    import app.database as db_mod
    import app.main as main_mod

    db_file = tmp_path / "test_mesh_sim.db"
    new_engine = db_mod.configure_engine(f"sqlite:///{db_file.as_posix()}")
    main_mod.engine = new_engine

    with TestClient(main_mod.app) as test_client:
        yield test_client

    new_engine.dispose()
