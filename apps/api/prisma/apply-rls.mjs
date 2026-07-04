// Applies every SQL file in prisma/rls/ (sorted) via `prisma db execute`.
// No extra deps — reuses the Prisma CLI + DATABASE_URL/DIRECT_URL.
import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const rlsDir = join(here, 'rls');
const schema = join(here, 'schema.prisma');

const files = readdirSync(rlsDir)
  .filter((f) => f.endsWith('.sql'))
  .sort();

if (files.length === 0) {
  console.log('No RLS files found.');
  process.exit(0);
}

for (const file of files) {
  const full = join(rlsDir, file);
  console.log(`→ applying ${file}`);
  execFileSync(
    'npx',
    ['prisma', 'db', 'execute', '--file', full, '--schema', schema],
    { stdio: 'inherit' },
  );
}
console.log('✓ RLS applied');
