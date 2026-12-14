const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const request = require('supertest');
const app = require('../index');

const samplePdf = path.join(__dirname, 'fixtures', 'sample1.pdf');

describe('PDF Lock & Unlock API (/pdf-security)', () => {
  it('locks a PDF with a password, rejects wrong password on unlock, and unlocks with correct password', async () => {
    const lockRes = await request(app)
      .post('/pdf-security/lock')
      .attach('pdf', samplePdf)
      .field('password', 'mySecret123')
      .responseType('blob');

    assert.equal(lockRes.status, 200);
    assert.ok(Buffer.isBuffer(lockRes.body));
    assert.ok(lockRes.body.length > 100);
    assert.ok(lockRes.body.subarray(0, 5).toString().startsWith('%PDF-'));

    const tempLockedPath = path.join(__dirname, 'fixtures', 'temp-locked-test.pdf');
    fs.writeFileSync(tempLockedPath, lockRes.body);

    try {
      const wrongUnlockRes = await request(app)
        .post('/pdf-security/unlock')
        .attach('pdf', tempLockedPath)
        .field('password', 'wrongPassword');

      assert.equal(wrongUnlockRes.status, 400);
      assert.match(wrongUnlockRes.body.error, /incorrect password/i);

      const okUnlockRes = await request(app)
        .post('/pdf-security/unlock')
        .attach('pdf', tempLockedPath)
        .field('password', 'mySecret123')
        .responseType('blob');

      assert.equal(okUnlockRes.status, 200);
      assert.ok(Buffer.isBuffer(okUnlockRes.body));
      assert.ok(okUnlockRes.body.subarray(0, 5).toString().startsWith('%PDF-'));
    } finally {
      if (fs.existsSync(tempLockedPath)) {
        fs.unlinkSync(tempLockedPath);
      }
    }
  });

  it('returns 400 when password is missing on lock', async () => {
    const res = await request(app)
      .post('/pdf-security/lock')
      .attach('pdf', samplePdf);

    assert.equal(res.status, 400);
    assert.match(res.body.error, /password is required/i);
  });
});
