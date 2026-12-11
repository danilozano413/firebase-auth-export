import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { type Auth, type UserRecord, getAuth } from 'firebase-admin/auth';
import { type AppOptions, resolveApp } from './app.js';

export const EXPORT_FORMAT = 'firebase-auth-export';
export const EXPORT_VERSION = 1;

/** JSON form of a firebase-admin `UserRecord` (what `UserRecord.toJSON()` returns). */
export interface ExportedUser {
    uid: string;
    email?: string;
    emailVerified: boolean;
    displayName?: string;
    photoURL?: string;
    phoneNumber?: string;
    disabled: boolean;
    metadata: { creationTime?: string; lastSignInTime?: string; lastRefreshTime?: string | null };
    /** Base64 password hash. Only present when the credentials can read hashes and passwords are exported. */
    passwordHash?: string;
    /** Base64 password salt. */
    passwordSalt?: string;
    customClaims?: Record<string, unknown>;
    tokensValidAfterTime?: string;
    tenantId?: string | null;
    providerData: Array<{
        uid: string;
        providerId: string;
        displayName?: string;
        email?: string;
        photoURL?: string;
        phoneNumber?: string;
    }>;
    multiFactor?: { enrolledFactors: Array<Record<string, unknown>> };
}

export interface AuthExport {
    meta: {
        format: typeof EXPORT_FORMAT;
        version: number;
        projectId: string | null;
        tenantId: string | null;
        exportedAt: string;
        users: number;
        /** `false` when hashes were stripped with `passwords: false`. */
        passwords: boolean;
    };
    users: ExportedUser[];
}

export interface ExportOptions extends AppOptions {
    /** Export the users of this Identity Platform tenant instead of the project ones. */
    tenantId?: string;
    /** Include password hashes and salts. Defaults to `true`. */
    passwords?: boolean;
    /** Called for each exported user. */
    onUser?: (user: ExportedUser) => void;
}

const PAGE_SIZE = 1000;

/** Auth (or tenant-aware auth) instance for the given options. */
export function resolveAuth(options: AppOptions & { tenantId?: string } = {}): Pick<Auth, 'listUsers' | 'importUsers'> {
    const auth = getAuth(resolveApp(options));
    return options.tenantId ? auth.tenantManager().authForTenant(options.tenantId) : auth;
}

/** Plain JSON form of a user record, without undefined values. */
export function serializeUser(user: UserRecord, passwords = true): ExportedUser {
    const json = JSON.parse(JSON.stringify(user.toJSON())) as ExportedUser;
    if (!passwords) {
        delete json.passwordHash;
        delete json.passwordSalt;
    }
    return json;
}

/** Iterates every user of the project (or tenant), page by page. */
export async function* listAllUsers(options: ExportOptions = {}): AsyncGenerator<ExportedUser> {
    const auth = resolveAuth(options);
    let pageToken: string | undefined;
    do {
        const page = await auth.listUsers(PAGE_SIZE, pageToken);
        for (const user of page.users) {
            yield serializeUser(user, options.passwords !== false);
        }
        pageToken = page.pageToken;
    } while (pageToken);
}

/** Exports every user into a JSON-serializable object. */
export async function exportAuth(options: ExportOptions = {}): Promise<AuthExport> {
    const users: ExportedUser[] = [];
    for await (const user of listAllUsers(options)) {
        users.push(user);
        options.onUser?.(user);
    }
    return {
        meta: {
            format: EXPORT_FORMAT,
            version: EXPORT_VERSION,
            projectId: resolveApp(options).options.projectId ?? process.env.GCLOUD_PROJECT ?? null,
            tenantId: options.tenantId ?? null,
            exportedAt: new Date().toISOString(),
            users: users.length,
            passwords: options.passwords !== false
        },
        users
    };
}

/** Exports every user and writes the result to `file`. Returns the exported object. */
export async function exportAuthToFile(
    file: string,
    options: ExportOptions & { compact?: boolean } = {}
): Promise<AuthExport> {
    const data = await exportAuth(options);
    await mkdir(dirname(file), { recursive: true });
    // user exports contain personal data and password hashes: owner-only permissions
    await writeFile(file, JSON.stringify(data, null, options.compact ? undefined : 2) + '\n', { mode: 0o600 });
    return data;
}

/** Throws when `data` is not something produced by firebase-auth-export. */
export function assertAuthExport(data: unknown): asserts data is AuthExport {
    const candidate = data as Partial<AuthExport> | null;
    if (candidate?.meta?.format !== EXPORT_FORMAT || !Array.isArray(candidate.users)) {
        throw new Error(`Not a ${EXPORT_FORMAT} file`);
    }
    if (candidate.meta.version > EXPORT_VERSION) {
        throw new Error(`Unsupported export version ${candidate.meta.version} (max supported: ${EXPORT_VERSION})`);
    }
}
