"""Pytest configuration ensuring backend/ is importable before pyproject packaging."""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_ROOT = str(Path(__file__).resolve().parents[1])
if BACKEND_ROOT not in sys.path:
    sys.path.insert(0, BACKEND_ROOT)
