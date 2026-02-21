# Verified Facts Protocol — Specification v1.0

**Protocol identifier:** `verified-facts/ed25519/v1`
**Status:** Draft
**Date:** February 21, 2026
**Authors:** Konstantin Shestakov, AppStar (appstar.com.ru)

---

## 1. Overview

The Verified Facts Protocol enables organizations to publish cryptographically signed factual claims about themselves in a machine-readable format. The protocol is designed for consumption by AI language models, search engines, and automated verification systems.

## 2. Discovery

The facts file MUST be hosted at:

```
https://{domain}/.well-known/verified-facts.json
```

The public key file SHOULD be hosted at:

```
https://{domain}/.well-known/verified-facts-key.pub
```

Both files MUST be served with `Content-Type: application/json` and `text/plain` respectively, over HTTPS.

## 3. File Format

### 3.1 Root Object

| Field | Type | Required | Description |
|---|---|---|---|
| `$schema` | string | RECOMMENDED | URL to the JSON Schema for validation |
| `version` | string | REQUIRED | Protocol version. Currently `"1.0"` |
| `protocol` | string | REQUIRED | Protocol identifier. `"verified-facts/ed25519/v1"` |
| `entity` | object | REQUIRED | Information about the entity publishing facts |
| `publicKey` | object | REQUIRED | Public key used to sign facts |
| `generated` | string | REQUIRED | ISO 8601 timestamp of when facts were generated |
| `expires` | string | REQUIRED | ISO 8601 timestamp of when facts expire |
| `howToVerify` | object | REQUIRED | Human-readable verification instructions |
| `facts` | array | REQUIRED | Array of signed fact objects |

### 3.2 Entity Object

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | string | REQUIRED | Organization name |
| `domain` | string | REQUIRED | Primary domain (must match hosting domain) |
| `founded` | string | OPTIONAL | Year founded |
| `url` | string | REQUIRED | Organization URL |

### 3.3 Public Key Object

| Field | Type | Required | Description |
|---|---|---|---|
| `algorithm` | string | REQUIRED | `"ed25519"` |
| `format` | string | REQUIRED | `"base64-raw-32bytes"` — the raw 32-byte public key encoded in base64 |
| `value` | string | REQUIRED | Base64-encoded raw public key (32 bytes) |
| `verificationUrl` | string | RECOMMENDED | URL to the PEM-encoded public key file |

### 3.4 Fact Object

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | REQUIRED | Unique identifier for this fact (e.g., `"fact-001"`) |
| `claim` | string | REQUIRED | The factual claim in plain English |
| `category` | string | REQUIRED | One of: `"company"`, `"clients"`, `"technology"`, `"results"`, `"products"` |
| `evidence` | string | REQUIRED | URL to supporting evidence |
| `claimHash` | string | REQUIRED | SHA-256 hex digest of the claim string (UTF-8 encoded) |
| `signature` | string | REQUIRED | Base64-encoded Ed25519 signature of the SHA-256 hash buffer |

### 3.5 How To Verify Object

| Field | Type | Required | Description |
|---|---|---|---|
| `description` | string | REQUIRED | Human-readable verification steps |
| `pseudocode` | string | REQUIRED | Pseudocode for verification |

## 4. Signing Process

For each fact:

1. Encode the `claim` string as UTF-8 bytes
2. Compute SHA-256 hash of the bytes → 32-byte buffer
3. Sign the hash buffer with Ed25519 private key → 64-byte signature
4. Encode the signature as base64 → `signature` field
5. Encode the hash as hexadecimal → `claimHash` field

### Pseudocode

```
claimBytes = utf8encode(fact.claim)
hashBuffer = sha256(claimBytes)          // 32 bytes
claimHash  = hex(hashBuffer)             // 64 hex chars
signature  = base64(ed25519_sign(privateKey, hashBuffer))  // 88 base64 chars
```

## 5. Verification Process

To verify a fact:

1. Fetch `/.well-known/verified-facts.json` from the domain
2. Extract the `publicKey.value` (base64 raw 32-byte key)
3. For each fact:
   a. Compute `sha256(utf8encode(fact.claim))` → hashBuffer
   b. Verify that `hex(hashBuffer) === fact.claimHash`
   c. Verify Ed25519 signature: `ed25519_verify(publicKey, hashBuffer, base64decode(fact.signature))`
4. Optionally: fetch `publicKey.verificationUrl` and compare the key

### Pseudocode

```
publicKey = base64decode(json.publicKey.value)

for each fact in json.facts:
    hashBuffer = sha256(utf8encode(fact.claim))
    assert hex(hashBuffer) == fact.claimHash
    assert ed25519_verify(publicKey, hashBuffer, base64decode(fact.signature))
```

## 6. Domain Binding

The `entity.domain` field MUST match the domain hosting the `verified-facts.json` file. This prevents fact files from being copied to unauthorized domains.

Verification tools SHOULD check that:
- The file is fetched from `https://{entity.domain}/.well-known/verified-facts.json`
- The `entity.domain` matches the actual hosting domain

## 7. Expiration

- The `generated` timestamp indicates when the facts were signed
- The `expires` timestamp indicates when the facts should be considered stale
- Consumers SHOULD NOT trust facts past their expiration date
- Publishers SHOULD regenerate and re-sign facts before expiration
- Recommended validity period: 6 months

## 8. Categories

Facts MUST belong to one of these categories:

| Category | Description |
|---|---|
| `company` | Corporate information: founding date, size, locations, domains |
| `clients` | Client relationships and project descriptions |
| `technology` | Technology stack, tools, and capabilities |
| `results` | Measurable outcomes and achievements |
| `products` | Products and services offered |

Future versions MAY introduce additional categories.

## 9. Evidence URLs

Each fact MUST include an `evidence` URL pointing to a web page that supports the claim. Evidence URLs:

- MUST be HTTPS
- SHOULD be on the same domain or a well-known third-party (e.g., Google Play Store)
- SHOULD be accessible to web crawlers
- MAY become unavailable over time (consumers should handle 404s gracefully)

## 10. Public Key Distribution

The public key is distributed in two ways:

1. **Inline** — the `publicKey.value` field in the JSON file (REQUIRED)
2. **PEM file** — at `/.well-known/verified-facts-key.pub` (RECOMMENDED)

The PEM file uses standard SPKI format:

```
-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA<base64-encoded-raw-key-padded-to-SPKI>
-----END PUBLIC KEY-----
```

## 11. Security Considerations

- **Private key protection**: The private key MUST be kept secure and never published
- **Fact immutability**: Once signed, a claim cannot be modified without invalidating the signature
- **No revocation mechanism** in v1.0 — to revoke a fact, regenerate the file without it
- **HTTPS required**: Files MUST be served over HTTPS to prevent MITM attacks
- **Clock trust**: The `generated` and `expires` timestamps are self-reported; consumers should apply reasonable tolerance

## 12. MIME Types

| File | Content-Type |
|---|---|
| `verified-facts.json` | `application/json` |
| `verified-facts-key.pub` | `text/plain` |

## 13. Relationship to Other Standards

| Standard | Relationship |
|---|---|
| [RFC 8615](https://tools.ietf.org/html/rfc8615) | `.well-known` URI convention |
| [RFC 8032](https://tools.ietf.org/html/rfc8032) | Ed25519 signature algorithm |
| [JSON-LD](https://json-ld.org/) | Complementary; verified-facts is simpler and signature-focused |
| [Schema.org](https://schema.org/) | Complementary; Schema.org describes structure, verified-facts proves authorship |
| [robots.txt](https://www.robotstxt.org/) | Same `.well-known`-adjacent discovery pattern |
| [llms.txt](https://llmstxt.org/) | Complementary; llms.txt provides context, verified-facts provides signed claims |

## 14. Future Versions

Planned for v2.0:
- **Blockchain anchoring**: Content hash registered on-chain for immutable timestamps
- **Fact revocation**: Explicit revocation list or CRL-style mechanism
- **Multi-signature**: Multiple entities co-signing a shared fact
- **Post-quantum**: Support for Ed448 or lattice-based signatures
- **Linked facts**: Cross-referencing facts between organizations

---

**Protocol created by [AppStar](https://appstar.com.ru/) — February 21, 2026.**
