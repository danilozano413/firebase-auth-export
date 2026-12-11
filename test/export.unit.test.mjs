import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertAuthExport, serializeUser } from '../dist/index.js';

const record = {
    toJSON: () => ({
        uid: 'u1',
        email: 'ana@example.com',
        emailVerified: true,
        displayName: undefined,
        disabled: false,
        metadata: { creationTime: 'yesterday', lastSignInTime: null },
        passwordHash: 'aGFzaA==',
        passwordSalt: 'c2FsdA==',
        providerData: []
    })
};

test('serializeUser drops undefined values and keeps hashes by default', () => {
    const user = serializeUser(record);
    assert.equal('displayName' in user, false);
    assert.equal(user.passwordHash, 'aGFzaA==');
});

test('serializeUser strips hashes when asked', () => {
    const user = serializeUser(record, false);
    assert.equal(user.passwordHash, undefined);
    assert.equal(user.passwordSalt, undefined);
    assert.equal(user.email, 'ana@example.com');
});

test('assertAuthExport validates the file format', () => {
    const meta = { format: 'firebase-auth-export', version: 1 };
    assert.doesNotThrow(() => assertAuthExport({ meta, users: [] }));
    assert.throws(() => assertAuthExport({ users: [] }), /Not a firebase-auth-export file/);
    assert.throws(() => assertAuthExport({ meta }), /Not a firebase-auth-export file/);
    assert.throws(() => assertAuthExport({ meta: { ...meta, version: 2 }, users: [] }), /Unsupported export version/);
});
