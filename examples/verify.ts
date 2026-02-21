/**
 * Example: Verify a verified-facts.json file
 *
 * Usage:
 *   npx tsx examples/verify.ts https://appstar.com.ru/.well-known/verified-facts.json
 *   npx tsx examples/verify.ts ./output/verified-facts.json
 *
 * Requirements:
 *   Node.js 18+
 */

import { createHash, verify, createPublicKey } from 'crypto';
import { readFileSync } from 'fs';

interface VerifiedFact {
  id: string;
  claim: string;
  category: string;
  evidence: string;
  claimHash: string;
  signature: string;
}

interface VerifiedFactsFile {
  version: string;
  protocol: string;
  entity: { name: string; domain: string; url: string };
  publicKey: { algorithm: string; format: string; value: string };
  generated: string;
  expires: string;
  facts: VerifiedFact[];
}

function reconstructPublicKey(rawBase64: string) {
  const rawBytes = Buffer.from(rawBase64, 'base64');
  if (rawBytes.length !== 32) {
    throw new Error(`Invalid public key length: ${rawBytes.length} (expected 32)`);
  }
  // Ed25519 SPKI DER prefix
  const prefix = Buffer.from('302a300506032b6570032100', 'hex');
  const derKey = Buffer.concat([prefix, rawBytes]);
  return createPublicKey({ key: derKey, format: 'der', type: 'spki' });
}

function verifyFact(fact: VerifiedFact, publicKey: ReturnType<typeof createPublicKey>): { valid: boolean; hashMatch: boolean } {
  // 1. Compute SHA-256 of claim
  const hashBuffer = createHash('sha256').update(fact.claim, 'utf8').digest();
  const computedHash = hashBuffer.toString('hex');
  const hashMatch = computedHash === fact.claimHash;

  // 2. Verify Ed25519 signature
  const sig = Buffer.from(fact.signature, 'base64');
  const valid = verify(null, hashBuffer, publicKey, sig);

  return { valid, hashMatch };
}

async function main() {
  const input = process.argv[2];
  if (!input) {
    console.error('Usage: npx tsx verify.ts <url-or-file>');
    process.exit(1);
  }

  let data: VerifiedFactsFile;

  if (input.startsWith('http')) {
    console.log(`Fetching ${input}...`);
    const res = await fetch(input);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    data = await res.json() as VerifiedFactsFile;
  } else {
    data = JSON.parse(readFileSync(input, 'utf-8'));
  }

  console.log(`\n=== Verified Facts: ${data.entity.name} (${data.entity.domain}) ===`);
  console.log(`Protocol: ${data.protocol}`);
  console.log(`Generated: ${data.generated}`);
  console.log(`Expires: ${data.expires}`);
  console.log(`Facts: ${data.facts.length}`);

  // Check expiration
  const now = new Date();
  const expires = new Date(data.expires);
  if (now > expires) {
    console.log(`\n⚠️  WARNING: Facts expired on ${data.expires}`);
  }

  // Reconstruct public key
  const publicKey = reconstructPublicKey(data.publicKey.value);
  console.log(`\nPublic key (base64): ${data.publicKey.value}`);

  // Verify each fact
  console.log(`\n--- Verification Results ---\n`);

  let passed = 0;
  let failed = 0;

  for (const fact of data.facts) {
    const { valid, hashMatch } = verifyFact(fact, publicKey);

    if (valid && hashMatch) {
      console.log(`  ✓ ${fact.id} [${fact.category}]`);
      console.log(`    "${fact.claim.substring(0, 80)}${fact.claim.length > 80 ? '...' : ''}"`);
      passed++;
    } else {
      console.log(`  ✗ ${fact.id} [${fact.category}]`);
      console.log(`    "${fact.claim.substring(0, 80)}${fact.claim.length > 80 ? '...' : ''}"`);
      if (!hashMatch) console.log(`    Hash mismatch!`);
      if (!valid) console.log(`    Signature invalid!`);
      failed++;
    }
  }

  console.log(`\n--- Summary ---`);
  console.log(`  Passed: ${passed}/${data.facts.length}`);
  console.log(`  Failed: ${failed}/${data.facts.length}`);
  console.log(`  Result: ${failed === 0 ? '✓ ALL VERIFIED' : '✗ VERIFICATION FAILED'}`);

  process.exit(failed > 0 ? 1 : 0);
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
