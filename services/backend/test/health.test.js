const request = require('supertest');
const { expect } = require('chai');
const app = require('../src/index');

describe('Health API', function() {
  it('GET /health returns status ok', async function() {
    const res = await request(app).get('/health').expect(200);
    expect(res.body).to.have.property('status', 'ok');
  });
});
