# firebase-auth-export

Export every Firebase Authentication user (profile, providers, custom claims, metadata and password hashes) to a JSON file. Use it from the command line or as a library.

To import the file back see [firebase-auth-import](https://github.com/danilozano413/firebase-auth-import); for timestamped backups with retention and restore see [firebase-auth-backup](https://github.com/danilozano413/firebase-auth-backup).

## Install

Requires Node.js 22.23+ and `firebase-admin` 12+ (peer dependency).

```bash
npm install github:danilozano413/firebase-auth-export firebase-admin
```

## CLI

```bash
npx firebase-auth-export --project my-project --output users.json
```

```
Usage: firebase-auth-export [options]

  -p, --project <id>         Firebase project id (default: from credentials/environment)
  -c, --credentials <file>   Service account JSON (default: Application Default Credentials)
  -t, --tenant <id>          Identity Platform tenant id
  -o, --output <file>        File to write (default: stdout)
      --no-passwords         Do not export password hashes and salts
      --compact              Do not indent the JSON
```

## Library

```ts
import { exportAuth, exportAuthToFile, listAllUsers } from 'firebase-auth-export';

await exportAuthToFile('users.json', { projectId: 'my-project' });

const data = await exportAuth({ app, passwords: false });

// or stream users without keeping them all in memory
for await (const user of listAllUsers({ app })) {
    console.log(user.uid, user.email);
}
```

| Option        | Default          | Description                                                                |
| ------------- | ---------------- | -------------------------------------------------------------------------- |
| `app`         |                  | An initialized firebase-admin app. Overrides `projectId` and `credentials` |
| `projectId`   | from credentials | Firebase project id                                                        |
| `credentials` | ADC              | Path to a service account JSON file                                        |
| `tenantId`    |                  | Identity Platform tenant to export                                         |
| `passwords`   | `true`           | Include `passwordHash` and `passwordSalt`                                  |
| `onUser`      |                  | Callback with each exported user                                           |

## File format

```json
{
    "meta": {
        "format": "firebase-auth-export",
        "version": 1,
        "projectId": "my-project",
        "tenantId": null,
        "exportedAt": "2024-05-17T09:30:05.123Z",
        "users": 1,
        "passwords": true
    },
    "users": [
        {
            "uid": "ana",
            "email": "ana@example.com",
            "emailVerified": true,
            "displayName": "Ana",
            "disabled": false,
            "metadata": { "creationTime": "Fri, 17 May 2024 09:00:00 GMT", "lastSignInTime": null },
            "passwordHash": "…base64…",
            "passwordSalt": "…base64…",
            "customClaims": { "admin": true },
            "providerData": [{ "uid": "ana@example.com", "providerId": "password", "email": "ana@example.com" }]
        }
    ]
}
```

Each user is the JSON form of a firebase-admin [`UserRecord`](https://firebase.google.com/docs/reference/admin/node/firebase-admin.auth.userrecord).

## Security

- The export contains personal data and, unless `--no-passwords` is used, password hashes. Files are written with owner-only permissions (`0600`); keep them out of version control.
- Password hashes are only returned when the credentials have the `firebaseauth.configs.getHashConfig` permission (for example the _Firebase Authentication Admin_ role). Otherwise `passwordHash` is missing or redacted.

## Related packages

These packages are designed to work together:

| Package                                                                                 | What it does                                                                       |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| [firebase-auth-export](https://github.com/danilozano413/firebase-auth-export)           | Export Authentication users to JSON                                                |
| [firebase-auth-import](https://github.com/danilozano413/firebase-auth-import)           | Import that JSON back into Authentication (uses `firebase-auth-export`)            |
| [firebase-auth-backup](https://github.com/danilozano413/firebase-auth-backup)           | Timestamped Authentication backups with retention and restore (uses the two above) |
| [firebase-firestore-export](https://github.com/danilozano413/firebase-firestore-export) | Export Cloud Firestore to type-preserving JSON                                     |
| [firebase-firestore-import](https://github.com/danilozano413/firebase-firestore-import) | Import that JSON back into Cloud Firestore (uses `firebase-firestore-export`)      |
| [firebase-project-backup](https://github.com/danilozano413/firebase-project-backup)     | Full project backup and restore (uses the export and import packages)              |

## Authentication

All the tools use [firebase-admin](https://firebase.google.com/docs/admin/setup). Credentials are resolved in this order:

1. `--credentials <service-account.json>` (or the `credentials` option).
2. [Application Default Credentials](https://cloud.google.com/docs/authentication/application-default-credentials): `GOOGLE_APPLICATION_CREDENTIALS`, `gcloud auth application-default login`, or the runtime service account on Google Cloud.

When the emulator variables (`FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`, `FIREBASE_STORAGE_EMULATOR_HOST`) are set, the tools talk to the [Firebase Emulator Suite](https://firebase.google.com/docs/emulator-suite) and need no credentials, only `--project`.

## Development

```bash
npm install
npm test              # unit tests
npm run test:emulator # integration tests against the Firebase emulators (needs Java)
```

## License

[Apache-2.0](LICENSE)
