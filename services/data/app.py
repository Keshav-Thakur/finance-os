"""
finance-os data service (FastAPI)
Handles CSV uploads, parsing, normalisation and staging.
"""
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path
import uuid, json, time

from parser import parse_csv

STAGING_DIR = Path(__file__).resolve().parent / 'staging'
STAGING_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title='finance-os data service', version='0.1.0')

app.add_middleware(
    CORSMiddleware,
    allow_origins=['*'],
    allow_methods=['*'],
    allow_headers=['*'],
)

@app.get('/health')
async def health():
    return {'status': 'ok'}

@app.post('/upload-csv')
async def upload_csv(file: UploadFile = File(...)):
    """Accept a CSV, run it through the parser, write staging JSONL, return job metadata."""
    job_id = f"job-{int(time.time())}-{uuid.uuid4().hex[:6]}"
    tmp_path = STAGING_DIR / f"{job_id}.csv"

    with open(tmp_path, 'wb') as f:
        f.write(await file.read())

    normalized = parse_csv(str(tmp_path))

    out_path = STAGING_DIR / f"{job_id}.jsonl"
    with open(out_path, 'w') as out:
        for row in normalized:
            out.write(json.dumps(row) + '\n')

    return {
        'job_id': job_id,
        'rows': len(normalized),
        'status': 'staged',
        'out_path': str(out_path),
    }

@app.get('/jobs/{job_id}')
async def get_job(job_id: str):
    """Return staging JSONL rows for a given job."""
    out_path = STAGING_DIR / f"{job_id}.jsonl"
    if not out_path.exists():
        return {'error': 'job not found'}, 404
    rows = [json.loads(l) for l in out_path.read_text().splitlines() if l.strip()]
    return {'job_id': job_id, 'rows': rows}
