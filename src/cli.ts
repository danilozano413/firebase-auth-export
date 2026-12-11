#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { exportAuth, exportAuthToFile } from './export.js';

const HELP = `Usage: firebase-auth-export [options]

Exports Firebase Authentication users to a JSON file.

Options:
  -p, --project <id>         Firebase project id (default: from credentials/environment)
  -c, --credentials <file>   Service account JSON (default: Application Default Credentials)
  -t, --tenant <id>          Identity Platform tenant id
  -o, --output <file>        File to write (default: stdout)
      --no-passwords         Do not export password hashes and salts
      --compact              Do not indent the JSON
  -v, --version              Print the version
  -h, --help                 Print this help
`;

async function main(): Promise<void> {
    const { values } = parseArgs({
        options: {
            project: { type: 'string', short: 'p' },
            credentials: { type: 'string', short: 'c' },
            tenant: { type: 'string', short: 't' },
            output: { type: 'string', short: 'o' },
            'no-passwords': { type: 'boolean' },
            compact: { type: 'boolean' },
            version: { type: 'boolean', short: 'v' },
            help: { type: 'boolean', short: 'h' }
        }
    });

    if (values.help) {
        process.stdout.write(HELP);
        return;
    }
    if (values.version) {
        const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
        process.stdout.write(`${pkg.version}\n`);
        return;
    }

    const options = {
        projectId: values.project,
        credentials: values.credentials,
        tenantId: values.tenant,
        passwords: !values['no-passwords'],
        compact: values.compact
    };

    if (values.output) {
        const data = await exportAuthToFile(values.output, options);
        process.stderr.write(`Exported ${data.meta.users} users to ${values.output}\n`);
    } else {
        const data = await exportAuth(options);
        process.stdout.write(JSON.stringify(data, null, values.compact ? undefined : 2) + '\n');
    }
}

main().catch((error: unknown) => {
    process.stderr.write(`firebase-auth-export: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
});
