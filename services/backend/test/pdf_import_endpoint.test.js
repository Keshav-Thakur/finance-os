process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://financeuser:financepass@127.0.0.1:5433/finance_os';
const request = require('supertest');
const expect = require('chai').expect;
const app = require('../src/index');
const fs = require('fs');
const path = require('path');

describe('PDF import endpoint', function() {
  it('returns 400 when no file provided', async () => {
    await request(app).post('/api/v1/imports/pdf').expect(400);
  });

  it('accepts a text-like PDF and returns job_id and detected rows or preview', async () => {
    this.timeout(10000);
    const tmpDir = path.join(__dirname, 'tmp');
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir);
    const samplePath = path.join(tmpDir, 'sample_pdf.txt');
    const sampleContent = '06-05-2026 Grocery Store 1,234.50\n07-05-2026 Online Payment -500.00\n';
    fs.writeFileSync(samplePath, sampleContent, 'utf8');

    const res = await request(app)
      .post('/api/v1/imports/pdf')
      .attach('file', samplePath, 'sample.pdf');

    expect(res.body).to.have.property('job_id');
    // should either include detected rows sample or a text_preview
    const hasRows = res.body.sample_rows || res.body.rows || (typeof res.body.rows_detected !== 'undefined');
    expect(hasRows).to.be.ok;
  });
});
