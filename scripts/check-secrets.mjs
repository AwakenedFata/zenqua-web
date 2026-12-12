import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const SECRET_PATTERNS = [
  { name: 'Groq API key', regex: /\bgsk_[A-Za-z0-9]{20,}\b/ },
  {
    name: 'Private key PEM block',
    regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  },
  {
    name: 'Supabase service-role JWT',
    regex: /\beyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\b/,
  },
  { name: 'Resend API key', regex: /\bre_[A-Za-z0-9]{20,}\b/ },
];

const IGNORED_PATH_PREFIXES = [
  '.git/',
  'node_modules/',
  '.agent/',
  '.agents/',
  'apps/mobile/build/',
];

function getCandidateFiles() {
  const out = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    encoding: 'utf8',
  });
  return [...new Set(out.split(/\r?\n/).filter(Boolean))];
}

const files = getCandidateFiles();
const findings = [];

for (const file of files) {
  if (file === '.env' || (/^\.env\./.test(file) && !file.endsWith('.example'))) {
    findings.push({ file, reason: 'Unignored real .env file detected' });
    continue;
  }
  if (IGNORED_PATH_PREFIXES.some((prefix) => file.startsWith(prefix))) continue;
  if (/\.(png|jpg|jpeg|avif|ico|woff2?|zip|jar|apk|mp4|lock)$/i.test(file)) continue;

  let content = '';
  try {
    content = readFileSync(file, 'utf8');
  } catch {
    continue;
  }

  for (const rule of SECRET_PATTERNS) {
    if (rule.regex.test(content)) {
      findings.push({ file, reason: `Matched ${rule.name}` });
    }
  }
}

if (findings.length > 0) {
  process.stderr.write('Secret hygiene check FAILED:\n');
  for (const f of findings) {
    process.stderr.write(` - ${f.file}: ${f.reason}\n`);
  }
  process.exit(1);
}

process.stdout.write(
  `Secret hygiene check PASS (${files.length} workspace files scanned, 0 findings).\n`,
);
