import sys
import json
from pathlib import Path
import shutil
import pytest
from fastapi.testclient import TestClient

# Ensure we can import the data ingest app
# ensure 'services' directory is on sys.path so we can import data.ingest as a package
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))
import importlib
ingest = importlib.import_module('data.ingest')

client = TestClient(ingest.app)


def _cleanup_staging():
    sd = ingest.STAGING_DIR
    if sd.exists():
        for p in sd.glob("*"):
            try:
                p.unlink()
            except Exception:
                pass


def test_upload_and_idempotency():
    _cleanup_staging()
    sample = Path(__file__).resolve().parent.parent / 'hdfc_sample.csv'
    assert sample.exists(), f"sample CSV not found at {sample}"

    with open(sample, 'rb') as f:
        files = {'file': ('hdfc_sample.csv', f, 'text/csv')}
        r = client.post('/upload-csv', files=files)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data['rows_parsed'] > 0
    assert data['rows_written'] == data['rows_parsed']

    out_path = Path(data['out_path'])
    assert out_path.exists()
    rows = [json.loads(l) for l in out_path.read_text().splitlines() if l.strip()]
    assert len(rows) == data['rows_written']

    # Upload same file again - should be idempotent (duplicates skipped)
    with open(sample, 'rb') as f:
        files = {'file': ('hdfc_sample.csv', f, 'text/csv')}
        r2 = client.post('/upload-csv', files=files)
    assert r2.status_code == 200, r2.text
    data2 = r2.json()
    # Expect duplicates skipped > 0 and nothing newly written
    assert data2['duplicates_skipped'] >= 1
    assert data2['rows_written'] == 0


if __name__ == '__main__':
    pytest.main([__file__])
