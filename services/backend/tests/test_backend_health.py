from pathlib import Path

def test_backend_index_exists():
    idx = Path(__file__).resolve().parent.parent / 'src' / 'index.js'
    assert idx.exists(), f"backend index.js not found at {idx}"
    txt = idx.read_text()
    assert "app.get('/health'" in txt or 'app.get("/health"' in txt
