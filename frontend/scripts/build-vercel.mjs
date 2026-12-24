import { spawnSync } from 'node:child_process';

const apiBaseUrl = process.env.BRANCHET_API_BASE_URL?.replace(/\/$/, '');
if (!apiBaseUrl) {
  throw new Error('Set BRANCHET_API_BASE_URL to the public HTTPS URL of the Branchet API.');
}

let parsedUrl;
try {
  parsedUrl = new URL(apiBaseUrl);
} catch {
  throw new Error('BRANCHET_API_BASE_URL must be a valid absolute URL.');
}
if (parsedUrl.protocol !== 'https:') {
  throw new Error('BRANCHET_API_BASE_URL must use HTTPS for the deployed frontend.');
}

const result = spawnSync(
  process.execPath,
  [
    'node_modules/@angular/cli/bin/ng.js',
    'build',
    '--configuration=production',
    `--define=__BRANCHET_API_BASE_URL__=${JSON.stringify(apiBaseUrl)}`,
  ],
  { stdio: 'inherit' },
);

if (result.error) throw result.error;
process.exit(result.status ?? 1);
