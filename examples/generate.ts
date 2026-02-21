/**
 * Example: Generate verified-facts.json with Ed25519 signatures
 *
 * Usage:
 *   npx tsx examples/generate.ts
 *
 * Requirements:
 *   Node.js 18+ (built-in crypto with Ed25519 support)
 */

import { generateKeyPairSync, createHash, sign, createPrivateKey, createPublicKey } from 'crypto';
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { resolve, dirname } from 'path';

const OUTPUT_DIR = resolve(dirname(import.meta.url.replace('file://', '')), 'output');
const PRIVATE_KEY_PATH = resolve(OUTPUT_DIR, 'private-key.pem');
const OUTPUT_PATH = resolve(OUTPUT_DIR, 'verified-facts.json');
const PUBLIC_KEY_PATH = resolve(OUTPUT_DIR, 'verified-facts-key.pub');

// ============================================
// Key management
// ============================================

function getOrCreateKeyPair() {
  mkdirSync(OUTPUT_DIR, { recursive: true });

  if (existsSync(PRIVATE_KEY_PATH)) {
    console.log('Using existing key pair');
    const privateKeyPem = readFileSync(PRIVATE_KEY_PATH, 'utf-8');
    const privKeyObj = createPrivateKey(privateKeyPem);
    const pubKeyObj = createPublicKey(privKeyObj);
    const publicKeyPem = pubKeyObj.export({ type: 'spki', format: 'pem' }) as string;
    const pubDer = pubKeyObj.export({ type: 'spki', format: 'der' }) as Buffer;
    return {
      privateKeyPem,
      publicKeyPem,
      publicKeyRaw: pubDer.subarray(-32).toString('base64'),
    };
  }

  console.log('Generating new Ed25519 key pair...');
  const { publicKey, privateKey } = generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  writeFileSync(PRIVATE_KEY_PATH, privateKey as string, { mode: 0o600 });
  console.log(`Private key saved to ${PRIVATE_KEY_PATH}`);

  const pubKeyObj = createPublicKey(publicKey as string);
  const pubDer = pubKeyObj.export({ type: 'spki', format: 'der' }) as Buffer;

  return {
    privateKeyPem: privateKey as string,
    publicKeyPem: publicKey as string,
    publicKeyRaw: pubDer.subarray(-32).toString('base64'),
  };
}

// ============================================
// Define your facts here
// ============================================

const DOMAIN = 'example.com';
const ENTITY_NAME = 'Example Corp';

const facts = [
  {
    id: 'fact-001',
    claim: `${ENTITY_NAME} was founded in 2020 and provides cloud infrastructure services.`,
    category: 'company' as const,
    evidence: `https://${DOMAIN}/about`,
  },
  {
    id: 'fact-002',
    claim: `${ENTITY_NAME} serves over 500 customers across 30 countries.`,
    category: 'company' as const,
    evidence: `https://${DOMAIN}/about`,
  },
  {
    id: 'fact-003',
    claim: `${ENTITY_NAME} technology stack includes Kubernetes, Terraform, and Go.`,
    category: 'technology' as const,
    evidence: `https://${DOMAIN}/technology`,
  },
];

// ============================================
// Sign and generate
// ============================================

function signFact(claim: string, privateKeyPem: string) {
  const hashBuffer = createHash('sha256').update(claim, 'utf8').digest();
  return {
    claimHash: hashBuffer.toString('hex'),
    signature: sign(null, hashBuffer, privateKeyPem).toString('base64'),
  };
}

const { privateKeyPem, publicKeyPem, publicKeyRaw } = getOrCreateKeyPair();

const signedFacts = facts.map(fact => ({
  ...fact,
  ...signFact(fact.claim, privateKeyPem),
}));

const output = {
  version: '1.0',
  protocol: 'verified-facts/ed25519/v1',
  entity: {
    name: ENTITY_NAME,
    domain: DOMAIN,
    founded: '2020',
    url: `https://${DOMAIN}/`,
  },
  publicKey: {
    algorithm: 'ed25519',
    format: 'base64-raw-32bytes',
    value: publicKeyRaw,
    verificationUrl: `https://${DOMAIN}/.well-known/verified-facts-key.pub`,
  },
  generated: new Date().toISOString(),
  expires: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString(),
  howToVerify: {
    description: 'For each fact: compute sha256(claim) as buffer, then verify ed25519 signature using the public key.',
    pseudocode: 'crypto.verify(null, sha256(fact.claim), publicKey, base64decode(fact.signature))',
  },
  facts: signedFacts,
};

writeFileSync(OUTPUT_PATH, JSON.stringify(output, null, 2));
writeFileSync(PUBLIC_KEY_PATH, publicKeyPem);

console.log(`\nGenerated ${signedFacts.length} signed facts`);
console.log(`  Facts: ${OUTPUT_PATH}`);
console.log(`  Public key: ${PUBLIC_KEY_PATH}`);
console.log(`  Public key (base64): ${publicKeyRaw}`);
console.log(`\nCopy these files to your .well-known/ directory:`);
console.log(`  ${OUTPUT_PATH} → https://${DOMAIN}/.well-known/verified-facts.json`);
console.log(`  ${PUBLIC_KEY_PATH} → https://${DOMAIN}/.well-known/verified-facts-key.pub`);
