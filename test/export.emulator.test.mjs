import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { before, test } from 'node:test';
import { promisify } from 'node:util';
import { getAuth } from 'firebase-admin/auth';
import { exportAuth, resolveApp } from '../dist/index.js';

const run = promisify(execFile);
const projectId = 'demo-test';
const auth = getAuth(resolveApp({ projectId }));

before(async () => {
    assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST, 'run with "npm run test:emulator"');
    const existing = await auth.listUsers();
    await auth.deleteUsers(existing.users.map((user) => user.uid));
    await auth.createUser({
        uid: 'ana',
        email: 'ana@example.com',
        password: 'secret1',
        displayName: 'Ana',
        emailVerified: true
    });
    await auth.createUser({ uid: 'bob', email: 'bob@example.com', password: 'secret2', disabled: true });
    await auth.createUser({ uid: 'phone', phoneNumber: '+34600000000' });
    await auth.setCustomUserClaims('ana', { admin: true });
});

test('exports every user with claims, providers and password hashes', async () => {
    const data = await exportAuth({ projectId });
    assert.equal(data.meta.format, 'firebase-auth-export');
    assert.equal(data.meta.users, 3);
    assert.equal(data.meta.projectId, projectId);

    const users = Object.fromEntries(data.users.map((user) => [user.uid, user]));
    assert.equal(users.ana.email, 'ana@example.com');
    assert.equal(users.ana.displayName, 'Ana');
    assert.deepEqual(users.ana.customClaims, { admin: true });
    assert.ok(users.ana.passwordHash);
    assert.equal(users.ana.providerData[0].providerId, 'password');
    assert.equal(users.bob.disabled, true);
    assert.equal(users.phone.phoneNumber, '+34600000000');
    assert.doesNotThrow(() => JSON.stringify(data));
});

test('passwords: false strips hashes', async () => {
    const data = await exportAuth({ projectId, passwords: false });
    assert.equal(data.meta.passwords, false);
    assert.ok(data.users.every((user) => !('passwordHash' in user) && !('passwordSalt' in user)));
});

test('cli writes an owner-only file', async () => {
    const file = join(tmpdir(), `auth-export-${process.pid}.json`);
    const { stderr } = await run(process.execPath, ['dist/cli.js', '-p', projectId, '-o', file]);
    assert.match(stderr, /Exported 3 users/);
    assert.equal((await stat(file)).mode & 0o777, 0o600);
    assert.equal(JSON.parse(await readFile(file, 'utf8')).users.length, 3);
    await rm(file);
});
