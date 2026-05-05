const request = require('supertest');
const { expect } = require('chai');
const app = require('../src/index');

if (!process.env.BACKEND_RUN_DB_TESTS) {
  console.log('Skipping Auth API DB tests. Set BACKEND_RUN_DB_TESTS=1 to enable.');
  describe.skip('Auth API (skipped - DB tests disabled)', function() {});
} else {
  describe('Auth API', function() {
  let server;
  before(function(done) {
    server = app.listen(0, done);
  });
  after(function(done) {
    server.close(done);
  });

  it('signup -> login -> refresh -> me', async function() {
    const ts = Date.now();
    const email = `ci_user_${ts}@example.com`;
    const password = 'Password123!';
    const display_name = 'CI User';

    // signup
    const s = await request(server).post('/api/v1/auth/signup').send({ email, password, display_name });
    expect(s.status).to.be.oneOf([200,201]);

    // login
    const l = await request(server).post('/api/v1/auth/login').send({ email, password, device_name: 'ci-test' });
    expect(l.status).to.equal(200);
    expect(l.body).to.have.property('accessToken');
    expect(l.body).to.have.property('refreshToken');

    const access = l.body.accessToken;
    const refresh = l.body.refreshToken;

    // me
    const me = await request(server).get('/api/v1/auth/me').set('Authorization', `Bearer ${access}`);
    expect(me.status).to.equal(200);
    expect(me.body.user).to.have.property('email', email.toLowerCase());

    // refresh
    const r = await request(server).post('/api/v1/auth/refresh').send({ refreshToken: refresh });
    expect(r.status).to.equal(200);
    expect(r.body).to.have.property('accessToken');
    expect(r.body).to.have.property('refreshToken');
  });
  });
}
