import { createHash, randomUUID } from 'node:crypto';
import { link, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = 'https://hiring.safeai.global/datasets/service-usage.json';
const target = fileURLToPath(new URL('../data/service-usage.json', import.meta.url));
const expectedHash = 'b819e48538d09905f4a7a8b7c9cafab2da390ae0dc642480c698ec87220412c3';
let observedHash;

function verify(bytes) {
  observedHash = createHash('sha256').update(bytes).digest('hex');
  if (observedHash !== expectedHash) throw new Error('SHA-256 mismatch.');
  if (!Array.isArray(JSON.parse(bytes.toString('utf8')))) {
    throw new Error('The dataset must be a JSON array.');
  }
}

async function setup() {
  const existing = await readFile(target).catch((error) => {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  });

  if (existing) {
    verify(existing);
    console.log(`Reused verified dataset at ${target}`);
    return;
  }

  const response = await fetch(source, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`Download returned HTTP ${response.status} ${response.statusText}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  verify(bytes);

  await mkdir(dirname(target), { recursive: true });
  const temporary = `${target}.${randomUUID()}.tmp`;
  await writeFile(temporary, bytes, { flag: 'wx' });
  try {
    // Publish the complete file atomically. A concurrent writer cannot be overwritten.
    await link(temporary, target);
  } finally {
    await rm(temporary);
  }
  console.log(`Downloaded and verified dataset at ${target}`);
}

try {
  await setup();
} catch (error) {
  console.error(`Dataset setup failed: ${error.message}`);
  if (error.cause) console.error(error.cause);
  console.error(`Source: ${source}\nTarget: ${target}`);
  console.error(`Expected SHA-256: ${expectedHash}\nObserved SHA-256: ${observedHash ?? 'unavailable'}`);
  console.error('If the target exists, move it aside. Save the original, unmodified dataset to the target path, then rerun the command.');
  process.exitCode = 1;
}
