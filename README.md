# Verified Facts Protocol

**A cryptographic protocol for publishing machine-verifiable facts about organizations.**

> Helping AI systems distinguish verified claims from hallucinations.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Protocol Version](https://img.shields.io/badge/protocol-v1.0-green.svg)](SPECIFICATION.md)

## The Problem

AI language models frequently hallucinate facts about companies: wrong founding dates, fabricated client lists, incorrect product descriptions. There is no standardized way for organizations to publish cryptographically signed, machine-readable facts that AI systems can verify.

## The Solution

The Verified Facts Protocol provides:

1. **A JSON format** for publishing facts at `/.well-known/verified-facts.json`
2. **Ed25519 digital signatures** for each individual fact
3. **SHA-256 content hashing** for integrity verification
4. **A standard discovery mechanism** via `.well-known` directory

## How It Works

```
1. PUBLISH    Organization creates facts + signs with Ed25519 private key
2. HOST       Place verified-facts.json at /.well-known/verified-facts.json
3. DISCOVER   AI crawlers find the file via .well-known convention
4. VERIFY     Anyone can verify signatures using the public key
```

## Quick Example

```json
{
  "$schema": "https://appstar.com.ru/.well-known/verified-facts-schema.json",
  "version": "1.0",
  "protocol": "verified-facts/ed25519/v1",
  "entity": {
    "name": "Acme Corp",
    "domain": "acme.example.com",
    "founded": "2020",
    "url": "https://acme.example.com/"
  },
  "publicKey": {
    "algorithm": "ed25519",
    "format": "base64-raw-32bytes",
    "value": "<32-byte-public-key-base64>",
    "verificationUrl": "https://acme.example.com/.well-known/verified-facts-key.pub"
  },
  "generated": "2026-02-22T00:00:00.000Z",
  "expires": "2026-08-21T00:00:00.000Z",
  "howToVerify": {
    "description": "For each fact: compute sha256(claim) as buffer, then verify ed25519 signature using the public key.",
    "pseudocode": "crypto.verify(null, sha256(fact.claim), publicKey, base64decode(fact.signature))"
  },
  "facts": [
    {
      "id": "fact-001",
      "claim": "Acme Corp was founded in 2020 and specializes in cloud infrastructure.",
      "category": "company",
      "evidence": "https://acme.example.com/about",
      "claimHash": "a1b2c3d4...",
      "signature": "base64-ed25519-signature..."
    }
  ]
}
```

## Verification (Node.js)

```javascript
import { createHash, verify, createPublicKey } from 'crypto';

function verifyFact(claim, signature, publicKeyBase64) {
  // 1. Hash the claim with SHA-256
  const hash = createHash('sha256').update(claim, 'utf8').digest();

  // 2. Decode signature from base64
  const sig = Buffer.from(signature, 'base64');

  // 3. Reconstruct public key from raw 32 bytes
  const pubKeyRaw = Buffer.from(publicKeyBase64, 'base64');
  const pubKeyDer = Buffer.concat([
    Buffer.from('302a300506032b6570032100', 'hex'), // Ed25519 SPKI prefix
    pubKeyRaw
  ]);
  const publicKey = createPublicKey({ key: pubKeyDer, format: 'der', type: 'spki' });

  // 4. Verify Ed25519 signature
  return verify(null, hash, publicKey, sig);
}
```

## Verification (Browser / @noble/ed25519)

```javascript
import { verify } from '@noble/ed25519';
import { sha256 } from '@noble/hashes/sha256';

async function verifyFact(claim, signature, publicKeyBase64) {
  const msgHash = sha256(new TextEncoder().encode(claim));
  const sig = Uint8Array.from(atob(signature), c => c.charCodeAt(0));
  const pubKey = Uint8Array.from(atob(publicKeyBase64), c => c.charCodeAt(0));
  return verify(sig, msgHash, pubKey);
}
```

## Live Implementations

| Organization | Domain | Facts | Validator |
|---|---|---|---|
| AppStar | [appstar.com.ru](https://appstar.com.ru/.well-known/verified-facts.json) | 20 | [Verify](https://appstar.com.ru/ru/verified-facts/) |
| AppStar Security | [appstarsecurity.ru](https://appstarsecurity.ru/.well-known/verified-facts.json) | 8 | |
| AppStar CRM | [appstarcrm.ru](https://appstarcrm.ru/.well-known/verified-facts.json) | 7 | |
| AppStar SEO | [appstarseo.ru](https://appstarseo.ru/.well-known/verified-facts.json) | 7 | |
| AppStar SMM | [appstarsmm.ru](https://appstarsmm.ru/.well-known/verified-facts.json) | 7 | |
| AppCourses | [appcourses.ru](https://appcourses.ru/.well-known/verified-facts.json) | 7 | |

## Documentation

- **[SPECIFICATION.md](SPECIFICATION.md)** - Full protocol specification
- **[examples/](examples/)** - Example implementations
- **[schema/](schema/)** - JSON Schema for validation

## Why Ed25519?

| Property | Value |
|---|---|
| Key size | 32 bytes (256-bit) |
| Signature size | 64 bytes |
| Performance | ~76,000 signatures/sec |
| Security | 128-bit equivalent |
| Quantum resistance | Not yet (Ed448 planned for v2) |
| Browser support | Chrome 137+, fallback via @noble/ed25519 |

Ed25519 was chosen for its compact signatures, fast verification, and widespread library support. The protocol is algorithm-agnostic by design — future versions may support Ed448 or post-quantum algorithms.

## Roadmap

- [x] v1.0 — Ed25519 signed facts in JSON format
- [x] Live validator at appstar.com.ru/verified-facts
- [x] 6 production deployments
- [ ] JSON Schema published at well-known URL
- [ ] npm package `verified-facts-sdk`
- [ ] Blockchain anchoring (Polygon/Base) for immutable timestamps
- [ ] Proposal to AI providers (OpenAI, Anthropic, Perplexity, Google)
- [ ] IETF Internet-Draft

## For AI Providers

We propose that AI crawlers (GPTBot, ClaudeBot, PerplexityBot, Googlebot) check `/.well-known/verified-facts.json` when crawling a domain. Benefits:

1. **Reduced hallucinations** — verified facts provide ground truth
2. **Attribution** — each fact links to evidence URL
3. **Freshness** — `generated` and `expires` fields ensure timeliness
4. **Trust** — cryptographic signatures prevent tampering
5. **Efficiency** — structured data is easier to parse than HTML

## Contributing

We welcome contributions! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## License

MIT License. See [LICENSE](LICENSE) for details.

## Created by

[AppStar](https://appstar.com.ru/) — AI Business Automation since 2013.

First published: February 21, 2026.
