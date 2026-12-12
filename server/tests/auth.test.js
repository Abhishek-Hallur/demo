import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { firebaseTestToken, googleFirebaseTestToken, loginWithFirebase } from './firebase-auth-helpers.js';
vi.mock('../src/middleware/firebaseIdentity.js', () => ({
  requireFirebaseIdentity(req, _res, next) {
    const [, provider, encodedEmail] = (req.headers.authorization || '').slice('Bearer '.length).split(':');
    const email = decodeURIComponent(encodedEmail || '');
    req.firebaseIdentity = {
      uid: `test:${email}`,
      email,
      email_verified: provider === 'google',
      firebase: { sign_in_provider: provider === 'google' ? 'google.com' : 'password' }
    };
    next();
  }
}));
import { app } from '../src/app.js';
import { runSeed } from '../src/scripts/seed.js';
import { Student } from '../src/models/Student.js';

describe('Health & Auth API', () => {
  it('returns 200 on /api/v1/health when connected', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.db).toBe('connected');
  });

  it('registers a parent account, prevents duplicate email, and strips passwordHash', async () => {
    await runSeed({ silent: true });
    const registration = { email: 'jordan@example.com' };
    const res = await request(app).post('/api/v1/auth/register').set('Authorization', `Bearer ${firebaseTestToken(registration.email)}`).send({
      name: 'Jordan Patil',
      ...registration,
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

    const managerLogin = await loginWithFirebase(request, app, 'manager@saferoad.edu');
    const approved = await request(app).patch(`/api/v1/users/${res.body.data.user._id}/approval`)
      .set('Authorization', `Bearer ${managerLogin.body.data.accessToken}`)
      .send({ status: 'approved' });
    expect(approved.status).toBe(200);
    expect(approved.body.data.approvalStatus).toBe('approved');
    const overview = await request(app).get('/api/v1/parent/overview').set('Authorization', `Bearer ${token}`);
    expect(overview.status).toBe(200);
    expect(overview.body.data.children).toHaveLength(1);

    const dup = await request(app).post('/api/v1/auth/register').set('Authorization', `Bearer ${firebaseTestToken(registration.email)}`).send({
      name: 'Jordan Lee',
      ...registration,
      phone: '9876543210', applicantType: 'school_parent', studentCode: 'STU-1001', relationshipToStudent: 'Parent', consent: true
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EMAIL_EXISTS');
    expect(dup.body.error.fields.email).toBeDefined();
  });

  it('validates input with standard error shape and blocks unmatched roster IDs', async () => {
    const res = await request(app).post('/api/v1/auth/register').set('Authorization', `Bearer ${firebaseTestToken('not-an-email')}`).send({
      name: 'A',
      email: 'not-an-email',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields.email).toBeDefined();

    await runSeed({ silent: true });
    const mismatch = await request(app).post('/api/v1/auth/register').set('Authorization', `Bearer ${firebaseTestToken('riya@example.com')}`).send({
      name: 'Riya Joshi', email: 'riya@example.com', phone: '9876543000',
      applicantType: 'school_parent', studentCode: 'STU-1001', relationshipToStudent: 'Guardian', consent: true
    });
    expect(mismatch.status).toBe(400);
    expect(mismatch.body.error.code).toBe('STUDENT_RECORD_MISMATCH');

    const noConsent = await request(app).post('/api/v1/auth/register').set('Authorization', `Bearer ${firebaseTestToken('consent@example.com')}`).send({
      name: 'Riya Joshi', email: 'consent@example.com', phone: '9876543210',
      applicantType: 'school_parent', studentCode: 'STU-1001', relationshipToStudent: 'Guardian', consent: false
    });
    expect(noConsent.status).toBe(400);
    expect(noConsent.body.error.fields.consent).toBeDefined();
  });

  it('lets staff enroll a student before a parent account exists, then links the approved parent request', async () => {
    await runSeed({ silent: true });
    const manager = await loginWithFirebase(request, app, 'manager@saferoad.edu');
    const enrolled = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${manager.body.data.accessToken}`)
      .send({
        fullName: 'Nisha Desai',
        studentCode: 'STU-9090',
        grade: 'Grade 5',
        emergencyContact: { name: 'Kavita Desai', phone: '9876543432', relation: 'Parent' }
      });

    expect(enrolled.status, JSON.stringify(enrolled.body)).toBe(201);
    expect(enrolled.body.data.parentId).toBeNull();

    const signup = await request(app)
      .post('/api/v1/auth/register')
      .set('Authorization', `Bearer ${firebaseTestToken('kavita@example.com')}`)
      .send({
        name: 'Kavita Desai',
        email: 'kavita@example.com',
        phone: '+91 98765 43432',
        applicantType: 'school_parent',
        studentCode: 'STU-9090',
        relationshipToStudent: 'Mother',
        consent: true
      });
    expect(signup.status, JSON.stringify(signup.body)).toBe(201);
    expect(signup.body.data.user.approvalStatus).toBe('pending');

    const approved = await request(app)
      .patch(`/api/v1/users/${signup.body.data.user._id}/approval`)
      .set('Authorization', `Bearer ${manager.body.data.accessToken}`)
      .send({ status: 'approved' });
    expect(approved.status, JSON.stringify(approved.body)).toBe(200);

    const savedStudent = await Student.findOne({ studentCode: 'STU-9090' }).lean();
    expect(String(savedStudent.parentId)).toBe(String(signup.body.data.user._id));

    const overview = await request(app)
      .get('/api/v1/parent/overview')
      .set('Authorization', `Bearer ${signup.body.data.accessToken}`);
    expect(overview.status).toBe(200);
    expect(overview.body.data.children.map((entry) => entry.student.fullName)).toContain('Nisha Desai');
  });

  it('keeps rejected and suspended accounts on the status-only path and records a status notification', async () => {
    await runSeed({ silent: true });
    const signup = await request(app).post('/api/v1/auth/register').set('Authorization', `Bearer ${firebaseTestToken('review@example.com')}`).send({
      name: 'Riya Joshi', email: 'review@example.com', phone: '9876543210',
      applicantType: 'school_parent', studentCode: 'STU-1001', relationshipToStudent: 'Guardian', consent: true
    });
    const manager = await loginWithFirebase(request, app, 'manager@saferoad.edu');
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
    const signup = await request(app).post('/api/v1/auth/register').set('Authorization', `Bearer ${firebaseTestToken('college@example.com')}`).send({
      name: 'Aarohi Patil', email: 'college@example.com', phone: '9876543210',
      applicantType: 'college_student', studentCode: 'STU-1001', consent: true
    });
    expect(signup.status).toBe(201);
    expect(signup.body.data.user.role).toBe('student');
    expect(signup.body.data.user.approvalStatus).toBe('pending');
    const manager = await loginWithFirebase(request, app, 'manager@saferoad.edu');
    const decision = await request(app).patch(`/api/v1/users/${signup.body.data.user._id}/approval`)
      .set('Authorization', `Bearer ${manager.body.data.accessToken}`).send({ status: 'approved' });
    expect(decision.status).toBe(200);
    const overview = await request(app).get('/api/v1/parent/overview').set('Authorization', `Bearer ${signup.body.data.accessToken}`);
    expect(overview.status).toBe(200);
    expect(overview.body.data.children).toHaveLength(1);
  });

  it('creates a Firebase-linked session, refreshes it, and removes legacy password endpoints', async () => {
    await runSeed({ silent: true });

    const agent = request.agent(app);
    const seeded = await loginWithFirebase(agent, app, 'claire.parent@saferoad.edu');
    const loginRes = seeded;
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

    const legacyLogin = await request(app).post('/api/v1/auth/login').send({ email: 'claire.parent@saferoad.edu', password: 'unused-test-input' });
    expect(legacyLogin.status).toBe(404);
    const legacyReset = await request(app).post('/api/v1/auth/reset-password').send({ token: 'unused-token', newPassword: 'NewSafePassword99' });
    expect(legacyReset.status).toBe(404);
  });

  it('links a verified Google identity to its matching school account', async () => {
    await runSeed({ silent: true });
    const googleSession = await request(app)
      .post('/api/v1/auth/firebase/session')
      .set('Authorization', `Bearer ${googleFirebaseTestToken('claire.parent@saferoad.edu')}`);

    expect(googleSession.status).toBe(200);
    expect(googleSession.body.data.user.email).toBe('claire.parent@saferoad.edu');
    expect(googleSession.body.data.accessToken).toBeTruthy();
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
    const loginRes = await loginWithFirebase(request, app, 'claire.parent@saferoad.edu');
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
