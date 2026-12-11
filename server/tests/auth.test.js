import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { runSeed } from '../src/scripts/seed.js';

describe('Health & Auth API', () => {
  it('returns 200 on /api/v1/health when connected', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.db).toBe('connected');
  });

  it('registers a parent account, prevents duplicate email, and strips passwordHash', async () => {
    await runSeed({ silent: true });
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Jordan Patil',
      email: 'jordan@example.com',
      password: 'Password123',
      phone: '+91 98765 43210',
      applicantType: 'school_parent',
      studentCode: 'STU-1001',
      relationshipToStudent: 'Parent',
      consent: true
    });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('parent');
    expect(res.body.data.user.approvalStatus).toBe('pending');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.headers['set-cookie']).toBeDefined();

    const token = res.body.data.accessToken;
    const restricted = await request(app).get('/api/v1/parent/overview').set('Authorization', `Bearer ${token}`);
    expect(restricted.status).toBe(403);
    expect(restricted.body.error.code).toBe('ACCOUNT_RESTRICTED');

    const status = await request(app).get('/api/v1/auth/approval-status').set('Authorization', `Bearer ${token}`);
    expect(status.status).toBe(200);
    expect(status.body.data.approvalStatus).toBe('pending');

    const managerLogin = await request(app).post('/api/v1/auth/login').send({ email: 'manager@saferoad.edu', password: 'SafeRoad123!' });
    const approved = await request(app).patch(`/api/v1/users/${res.body.data.user._id}/approval`)
      .set('Authorization', `Bearer ${managerLogin.body.data.accessToken}`)
      .send({ status: 'approved' });
    expect(approved.status).toBe(200);
    expect(approved.body.data.approvalStatus).toBe('approved');
    const overview = await request(app).get('/api/v1/parent/overview').set('Authorization', `Bearer ${token}`);
    expect(overview.status).toBe(200);
    expect(overview.body.data.children).toHaveLength(1);

    const dup = await request(app).post('/api/v1/auth/register').send({
      name: 'Jordan Lee',
      email: 'jordan@example.com',
      password: 'Password123',
      phone: '9876543210', applicantType: 'school_parent', studentCode: 'STU-1001', relationshipToStudent: 'Parent', consent: true
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EMAIL_EXISTS');
    expect(dup.body.error.fields.email).toBeDefined();
  });

  it('validates input with standard error shape and blocks unmatched roster IDs', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'weak'
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields.email).toBeDefined();
    expect(res.body.error.fields.password).toBeDefined();

    await runSeed({ silent: true });
    const mismatch = await request(app).post('/api/v1/auth/register').send({
      name: 'Riya Joshi', email: 'riya@example.com', password: 'Password123', phone: '9876543000',
      applicantType: 'school_parent', studentCode: 'STU-1001', relationshipToStudent: 'Guardian', consent: true
    });
    expect(mismatch.status).toBe(400);
    expect(mismatch.body.error.code).toBe('STUDENT_RECORD_MISMATCH');

    const noConsent = await request(app).post('/api/v1/auth/register').send({
      name: 'Riya Joshi', email: 'consent@example.com', password: 'Password123', phone: '9876543210',
      applicantType: 'school_parent', studentCode: 'STU-1001', relationshipToStudent: 'Guardian', consent: false
    });
    expect(noConsent.status).toBe(400);
    expect(noConsent.body.error.fields.consent).toBeDefined();
  });

  it('keeps rejected and suspended accounts on the status-only path and records a status notification', async () => {
    await runSeed({ silent: true });
    const signup = await request(app).post('/api/v1/auth/register').send({
      name: 'Riya Joshi', email: 'review@example.com', password: 'Password123', phone: '9876543210',
      applicantType: 'school_parent', studentCode: 'STU-1001', relationshipToStudent: 'Guardian', consent: true
    });
    const manager = await request(app).post('/api/v1/auth/login').send({ email: 'manager@saferoad.edu', password: 'SafeRoad123!' });
    const reject = await request(app).patch(`/api/v1/users/${signup.body.data.user._id}/approval`)
      .set('Authorization', `Bearer ${manager.body.data.accessToken}`).send({ status: 'rejected' });
    expect(reject.status).toBe(200);
    expect(reject.body.data.approvalStatus).toBe('rejected');
    const blocked = await request(app).get('/api/v1/parent/overview').set('Authorization', `Bearer ${signup.body.data.accessToken}`);
    expect(blocked.status).toBe(403);
    const status = await request(app).get('/api/v1/auth/approval-status').set('Authorization', `Bearer ${signup.body.data.accessToken}`);
    expect(status.body.data.approvalStatus).toBe('rejected');
    expect(status.body.data.latestNotice.title).toMatch(/not approved/i);
    const suspended = await request(app).patch(`/api/v1/users/${signup.body.data.user._id}/approval`)
      .set('Authorization', `Bearer ${manager.body.data.accessToken}`).send({ status: 'suspended' });
    expect(suspended.status).toBe(200);
    expect(suspended.body.data.approvalStatus).toBe('suspended');
  });

  it('registers college applicants as students and only enables their linked transport record after staff approval', async () => {
    await runSeed({ silent: true });
    const signup = await request(app).post('/api/v1/auth/register').send({
      name: 'Aarohi Patil', email: 'college@example.com', password: 'Password123', phone: '9876543210',
      applicantType: 'college_student', studentCode: 'STU-1001', consent: true
    });
    expect(signup.status).toBe(201);
    expect(signup.body.data.user.role).toBe('student');
    expect(signup.body.data.user.approvalStatus).toBe('pending');
    const manager = await request(app).post('/api/v1/auth/login').send({ email: 'manager@saferoad.edu', password: 'SafeRoad123!' });
    const decision = await request(app).patch(`/api/v1/users/${signup.body.data.user._id}/approval`)
      .set('Authorization', `Bearer ${manager.body.data.accessToken}`).send({ status: 'approved' });
    expect(decision.status).toBe(200);
    const overview = await request(app).get('/api/v1/parent/overview').set('Authorization', `Bearer ${signup.body.data.accessToken}`);
    expect(overview.status).toBe(200);
    expect(overview.body.data.children).toHaveLength(1);
  });

  it('logs in, refreshes token via httpOnly cookie, changes password, and supports dev reset', async () => {
    await runSeed({ silent: true });

    const agent = request.agent(app);
    const loginRes = await agent.post('/api/v1/auth/login').send({
      email: 'claire.parent@saferoad.edu',
      password: 'SafeRoad123!'
    });
    expect(loginRes.status).toBe(200);
    const token1 = loginRes.body.data.accessToken;

    const meRes = await agent
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token1}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('claire.parent@saferoad.edu');

    const refreshRes = await agent.post('/api/v1/auth/refresh');
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'claire.parent@saferoad.edu' });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.data.devResetToken).toBeTruthy();

    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({
        token: forgotRes.body.data.devResetToken,
        newPassword: 'NewSafePassword99'
      });
    expect(resetRes.status).toBe(200);

    const newLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'claire.parent@saferoad.edu',
      password: 'NewSafePassword99'
    });
    expect(newLogin.status).toBe(200);
  });

  it('rejects missing, invalid, and expired tokens', async () => {
    const noAuth = await request(app).get('/api/v1/auth/me');
    expect(noAuth.status).toBe(401);
    expect(noAuth.body.error.code).toBe('UNAUTHORIZED');

    const expiredToken = jwt.sign(
      { sub: '507f1f77bcf86cd799439011', role: 'parent', email: 'x@y.com' },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: '-10s' }
    );
    const expiredRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it('uploads and removes a profile avatar image', async () => {
    await runSeed({ silent: true });
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'claire.parent@saferoad.edu',
      password: 'SafeRoad123!'
    });
    const token = loginRes.body.data.accessToken;

    // 1x1 PNG buffer
    const pngBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );

    const uploadRes = await request(app)
      .post('/api/v1/auth/me/avatar')
      .set('Authorization', `Bearer ${token}`)
      .attach('avatar', pngBuffer, { filename: 'avatar.png', contentType: 'image/png' });

    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.data.user.avatarUrl).toMatch(/^\/uploads\/.+\.png$/);

    const badTypeRes = await request(app)
      .post('/api/v1/auth/me/avatar')
      .set('Authorization', `Bearer ${token}`)
      .attach('avatar', Buffer.from('hello'), { filename: 'bad.txt', contentType: 'text/plain' });

    expect(badTypeRes.status).toBe(400);
    expect(badTypeRes.body.error.code).toBe('INVALID_FILE_TYPE');

    const delRes = await request(app)
      .delete('/api/v1/auth/me/avatar')
      .set('Authorization', `Bearer ${token}`);

    expect(delRes.status).toBe(200);
    expect(delRes.body.data.user.avatarUrl).toBe('');
  });
});
