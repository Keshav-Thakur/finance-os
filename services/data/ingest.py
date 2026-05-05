"""Ingestion pipeline service (FastAPI)
Endpoints:
- POST /upload-csv : accept CSV file, parse, write normalized JSONL to staging, return job id and counts
- Ensures idempotency by avoiding duplicate row_hash across staging
- Writes ingest_jobs metadata to STAGING_DIR/ingest_jobs.jsonl
"""
from fastapi import FastAPI, UploadFile, File
from pathlib import Path
import uuid, json, time, hashlib
from .parser import parse_csv

app = FastAPI()
STAGING_DIR = Path(__file__).resolve().parent / 'staging'
STAGING_DIR.mkdir(parents=True, exist_ok=True)

INGEST_JOBS = STAGING_DIR / 'ingest_jobs.jsonl'


def _file_hash(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        while True:
            chunk = f.read(8192)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def _existing_row_hashes():
    hashes = set()
    for p in STAGING_DIR.glob('*.jsonl'):
        try:
            with open(p, 'r') as f:
                for line in f:
                    try:
                        obj = json.loads(line)
                        rh = obj.get('row_hash')
                        if rh:
                            hashes.add(rh)
                    except Exception:
                        continue
        except Exception:
            continue
    return hashes


@app.post('/upload-csv')
async def upload_csv(file: UploadFile = File(...)):
    job_id = f"job-{int(time.time())}-{uuid.uuid4().hex[:6]}"
    tmp_path = STAGING_DIR / f"{job_id}.csv"
    # save upload to staging CSV
    with open(tmp_path, 'wb') as f:
        content = await file.read()
        f.write(content)
    file_hash = _file_hash(tmp_path)

    # parse (uses parser.parse_csv)
    normalized = parse_csv(str(tmp_path))

    existing = _existing_row_hashes()
    out_path = STAGING_DIR / f"{job_id}.jsonl"
    written = 0
    duplicates = 0
    with open(out_path, 'w') as out:
        for row in normalized:
            if row.get('row_hash') in existing:
                duplicates += 1
                continue
            out.write(json.dumps(row) + "\n")
            written += 1
    # append job metadata
    job_meta = {
        'job_id': job_id,
        'file_name': f.name,
        'file_hash': file_hash,
        'rows_parsed': len(normalized),
        'rows_written': written,
        'duplicates_skipped': duplicates,
        'out_path': str(out_path),
        'created_at': int(time.time())
    }
    with open(INGEST_JOBS, 'a') as j:
        j.write(json.dumps(job_meta) + "\n")

    return {"job_id": job_id, "rows_parsed": len(normalized), "rows_written": written, "duplicates_skipped": duplicates, "out_path": str(out_path)}


@app.get('/health')
async def health():
    return {'status': 'ok'}
