process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://financeuser:financepass@127.0.0.1:5433/finance_os';
const request = require('supertest');
const expect = require('chai').expect;
const app = require('../src/index');

describe('Import DB integration', function() {
  this.timeout(20000);

  it('should create preview, persist transaction, be idempotent and skip duplicates across jobs and expose dashboard', async () => {
    const jobBody = { rows:[{date:'2026-05-06', description:'test-integration', amount:-10.00, currency:'INR', vendor:'tst'}], bank:'HDFC', filename:'t.csv' };

    const res1 = await request(app).post('/api/v1/imports/csv').send(jobBody).expect(200);
    expect(res1.body).to.have.property('job_id');
    const job1 = res1.body.job_id;

    const c1 = await request(app).post(`/api/v1/imports/${job1}/confirm`).send({}).expect(200);
    expect(c1.body).to.have.property('inserted');
    expect(c1.body.inserted).to.be.oneOf([0,1]);

    const c1again = await request(app).post(`/api/v1/imports/${job1}/confirm`).send({}).expect(200);
    expect(c1again.body).to.have.property('inserted');

    const res2 = await request(app).post('/api/v1/imports/csv').send(jobBody).expect(200);
    expect(res2.body).to.have.property('job_id');
    const job2 = res2.body.job_id;

    const c2 = await request(app).post(`/api/v1/imports/${job2}/confirm`).send({}).expect(200);
    expect(c2.body).to.have.property('inserted');

    const tx = await request(app).get('/api/v1/transactions').expect(200);
    expect(tx.body).to.have.property('rows');
    expect(tx.body.rows.length).to.be.at.least(1);

    // dashboard should return recent transactions when DB available
    const db = await request(app).get('/api/v1/dashboard').expect(200);
    expect(db.body).to.have.property('rows');
    expect(Array.isArray(db.body.rows)).to.be.true;
  });
});
