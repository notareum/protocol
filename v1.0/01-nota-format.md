# 01 -- .nota File Format

## Abstract

This document specifies the `.nota` file format: a portable, cryptographically signed JSON document for blockchain resource sharing. The format serves as the Universal Transfer Interface (UTI) of the Notareum Protocol, enabling human-readable, machine-verifiable exchange of wallet addresses, smart contracts, transaction hashes, NFTs, IPFS content, and arbitrary metadata.

## Motivation

Blockchain resources are currently shared as raw hexadecimal strings through unverified channels. The `.nota` format establishes a standard container that:

- Encodes the resource with sufficient context to eliminate ambiguity (chain, type, identifier)
- Includes a cryptographic signature proving the submitter's ownership or authorization
- Carries optional human-readable metadata (name, alias, description)
- Embeds verification state so recipients know whether validators have attested to the resource
- Is small enough to share over messaging apps, email, QR codes, and NFC tags

## Specification

### MIME Type

Files using this format MUST use the MIME type:

```
application/vnd.notareum.nota+json
```

File extension: `.nota`

### Schema Version

Every `.nota` file MUST include a `version` field. The current schema version is `"1.0"`. Parsers encountering unknown versions SHOULD reject the file and report an unsupported version error.

### Complete Schema

A `.nota` file is a JSON object with the following top-level fields. Fields marked **REQUIRED** MUST be present; fields marked **OPTIONAL** MAY be omitted.

```json
{
  "version": "1.0",
  "type": "<resource-type>",
  "chain": {
    "name": "<chain-name>",
    "chainId": <integer>,
    "network": "<network-name>"
  },
  "resource": {
    "identifier": "<resource-identifier>",
    "name": "<human-readable-name>",
    "alias": "<alias-string>",
    "description": "<description>",
    "metadata": {}
  },
  "verification": {
    "status": "<status>",
    "level": "<level>",
    "validators": [],
    "proofHash": "0x..."
  },
  "signature": {
    "algorithm": "<algorithm>",
    "curve": "<curve>",
    "address": "0x...",
    "message": "...",
    "signature": "0x...",
    "timestamp": <unix-timestamp>
  },
  "issuer": {
    "address": "0x...",
    "name": "<entity-name>",
    "verified": <boolean>,
    "entityType": "<entity-type>"
  }
}
```

### Field Definitions

#### Root Level

| Field | Type | Required | Description |
|---|---|---|---|
| `version` | string | REQUIRED | Schema version. MUST be `"1.0"` for this specification. |
| `type` | string | REQUIRED | Resource type. See [Resource Types](#resource-types). |
| `chain` | object | REQUIRED | Chain context. See [Chain Object](#chain-object). |
| `resource` | object | REQUIRED | The resource itself. See [Resource Object](#resource-object). |
| `verification` | object | OPTIONAL | Verification state. SHOULD be present if the resource has been submitted for verification. |
| `signature` | object | REQUIRED | Cryptographic signature. See [Signature Object](#signature-object). |
| `issuer` | object | OPTIONAL | Issuer metadata. |

#### Chain Object

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | string | REQUIRED | Canonical chain name (e.g., `"ethereum"`, `"bitcoin"`, `"solana"`, `"polygon"`, `"arbitrum"`, `"optimism"`, `"bnb"`, `"avalanche"`). |
| `chainId` | integer | REQUIRED for EVM chains | EIP-155 chain ID. MUST be `0` for non-EVM chains where chain IDs are not applicable. |
| `network` | string | OPTIONAL | Network qualifier. Common values: `"mainnet"`, `"testnet"`, `"devnet"`. Defaults to `"mainnet"` when omitted. |

**EVM Chain IDs (non-exhaustive)**:

| Chain | Chain ID |
|---|---|
| Ethereum Mainnet | 1 |
| Polygon | 137 |
| Arbitrum One | 42161 |
| Optimism | 10 |
| BNB Chain | 56 |
| Avalanche C-Chain | 43114 |
| Base | 8453 |

#### Resource Object

| Field | Type | Required | Description |
|---|---|---|---|
| `identifier` | string | REQUIRED | The canonical resource identifier. Format depends on `type`. See [Identifier Format by Type](#identifier-format-by-type). |
| `name` | string | OPTIONAL | Human-readable name for the resource (e.g., `"Notareum Labs Treasury"`). |
| `alias` | string | OPTIONAL | Short alias (e.g., `"alice.nota"`). If present and registered on-chain, it MUST match the alias in the registry ([02-resource-registry]). |
| `description` | string | OPTIONAL | Free-form description. SHOULD be kept under 500 characters. |
| `metadata` | object | OPTIONAL | Arbitrary structured metadata. Schema is resource-type-specific. See [Metadata Schemas](#metadata-schemas). |

#### Verification Object

| Field | Type | Required | Description |
|---|---|---|---|
| `status` | string | REQUIRED | Verification status. One of: `"unverified"`, `"pending"`, `"verified"`, `"disputed"`, `"revoked"`. |
| `level` | string | OPTIONAL | Verification level achieved. One of: `"basic"`, `"enhanced"`, `"institutional"`. |
| `validators` | array | OPTIONAL | Array of validator addresses that submitted approving attestations. |
| `proofHash` | string | OPTIONAL | `bytes32` hex string: hash of off-chain proof material anchored on-chain. |

**Verification Status Definitions**:

- `"unverified"`: Valid signature present but no validator consensus reached.
- `"pending"`: Verification request submitted to the Verification Engine; awaiting quorum.
- `"verified"`: Consensus reached; resource anchored in the Global Identity Registry.
- `"disputed"`: Conflicting claims submitted; under governance review.
- `"revoked"`: Previously verified but revoked by the owner or governance.

#### Signature Object

| Field | Type | Required | Description |
|---|---|---|---|
| `algorithm` | string | REQUIRED | Signing algorithm. MUST be `"ECDSA"` for EVM chains; MAY be `"EdDSA"` for ed25519-based chains (Solana, near). |
| `curve` | string | REQUIRED | Elliptic curve. MUST be `"secp256k1"` for EVM chains. MAY be `"ed25519"` for non-EVM. |
| `address` | string | REQUIRED | The signing address. For EVM chains: checksummed `0x`-prefixed 20-byte hex. |
| `message` | string | REQUIRED | The canonical message that was signed. See [Canonical Message Construction](#canonical-message-construction). |
| `signature` | string | REQUIRED | The cryptographic signature. For EVM ECDSA: 65-byte `0x`-prefixed hex (r, s, v). |
| `timestamp` | integer | REQUIRED | Unix timestamp (seconds) at signing time. |

#### Issuer Object

| Field | Type | Required | Description |
|---|---|---|---|
| `address` | string | REQUIRED | On-chain address of the issuing entity. |
| `name` | string | OPTIONAL | Human-readable entity name. |
| `verified` | boolean | OPTIONAL | Whether the issuer is itself a verified entity in the registry. |
| `entityType` | string | OPTIONAL | Entity classification. One of: `"individual"`, `"organization"`. |

### Resource Types

The `type` field MUST be one of the well-known resource type values. These map directly to the `uint8` type constants in `NotareumNotaRegistry`. New types MAY be added through governance (see [02-resource-registry]):

| Type String | Enum Value | Description |
|---|---|---|
| `"address"` | `ADDRESS` (0) | Wallet addresses with optional ENS/SNS domain metadata. |
| `"transaction"` | `TRANSACTION` (1) | Transaction hashes, pre-signed transactions, or payment requests. |
| `"contract"` | `CONTRACT` (2) | Smart contract addresses with optional ABI, function templates, and source references. |
| `"ipfs"` | `IPFS` (3) | IPFS content identifiers (CIDs) with optional file metadata and gateway URLs. Note: the registry enum name is `IPFS`; the whitepaper calls this type `"ipfs"` in file format context. |
| `"nft"` | `NFT` (4) | NFT token contracts with token ID, metadata URI, and ownership proof. |
| `"metadata"` | `METADATA` (5) | Arbitrary structured data: DID documents, attestations, credentials. |

**Note on type constants**: The `NotareumNotaRegistry` contract defines well-known type constants as `uint8` values: `TYPE_ADDRESS=0`, `TYPE_TRANSACTION=1`, `TYPE_CONTRACT=2`, `TYPE_IPFS=3`, `TYPE_NFT=4`, `TYPE_METADATA=5`. Additional types MAY be added via governance using `addResourceType()`. TypeScript implementations MUST use these exact integer values when computing resource IDs and interacting with the registry. See [02-resource-registry].

### Identifier Format by Type

| Type | Identifier Format | Example |
|---|---|---|
| `"address"` | Checksummed hex address (EVM) or native format (non-EVM) | `"0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045"` |
| `"transaction"` | `0x`-prefixed 32-byte transaction hash | `"0xabcdef1234..."` |
| `"contract"` | Checksummed hex address | `"0x1234567890abcdef..."` |
| `"ipfs"` | CIDv0 or CIDv1 string, optionally prefixed with `ipfs://` | `"ipfs://QmXoypiz..."` |
| `"nft"` | `<contract-address>/<token-id>` | `"0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D/1"` |
| `"metadata"` | DID string or arbitrary URI | `"did:ethr:0x1234..."` |

Identifiers MUST be encoded as UTF-8 bytes when computing the resource ID.

### Metadata Schemas

The `resource.metadata` object is type-specific. Implementations MUST validate metadata against the schema for the declared `type`.

#### Address Metadata

```json
{
  "ens": "vitalik.eth",
  "tags": ["treasury", "multisig"],
  "multisig": true,
  "signers": 3,
  "threshold": 2
}
```

#### Transaction Metadata

```json
{
  "blockNumber": 18000000,
  "value": "1000000000000000000",
  "token": "ETH",
  "from": "0x...",
  "to": "0x..."
}
```

#### Contract Metadata

```json
{
  "name": "Uniswap V3 Router",
  "abi": [...],
  "verified": true,
  "sourceUrl": "https://etherscan.io/address/0x..."
}
```

#### IPFS Metadata

```json
{
  "filename": "document.pdf",
  "mimeType": "application/pdf",
  "size": 102400,
  "gateway": "https://ipfs.io/ipfs/QmXoypiz..."
}
```

#### NFT Metadata

```json
{
  "collection": "Bored Ape Yacht Club",
  "tokenId": "1",
  "metadataUri": "ipfs://Qm...",
  "owner": "0x..."
}
```

### Canonical Message Construction

When signing a `.nota` file, the signer MUST construct a canonical message as follows:

1. Take the `resource` object from the file.
2. Serialize it to a canonical JSON string (keys sorted alphabetically, no extra whitespace).
3. Prepend the string `"Notareum v1.0 | "`.
4. Append `" | " + timestamp` where `timestamp` is the Unix timestamp in seconds.

Example canonical message:

```
Notareum v1.0 | {"alias":"alice.nota","description":"Main wallet","identifier":"0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045","name":"Alice Main Wallet"} | 1700000000
```

For EVM chains, the message MUST be signed using EIP-191 personal sign (`eth_sign`): the signing implementation MUST prepend `"\x19Ethereum Signed Message:\n" + len(message)` before hashing.

Verifiers MUST reconstruct the message from the `resource` object and `signature.timestamp` and compare against the provided `signature.message`.

### File Size Constraints

- Typical size: 1-2 KB
- Maximum permitted size: 64 KB
- `resource.metadata` objects MUST NOT exceed 32 KB

### Complete Example

```json
{
  "version": "1.0",
  "type": "address",
  "chain": {
    "name": "ethereum",
    "chainId": 1,
    "network": "mainnet"
  },
  "resource": {
    "identifier": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
    "name": "Vitalik Buterin",
    "alias": "vitalik.nota",
    "description": "Publicly known Ethereum address",
    "metadata": {
      "ens": "vitalik.eth"
    }
  },
  "verification": {
    "status": "verified",
    "level": "basic",
    "validators": [
      "0xValidator1...",
      "0xValidator2...",
      "0xValidator3..."
    ],
    "proofHash": "0xabcdef1234567890..."
  },
  "signature": {
    "algorithm": "ECDSA",
    "curve": "secp256k1",
    "address": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
    "message": "Notareum v1.0 | {\"alias\":\"vitalik.nota\",\"description\":\"Publicly known Ethereum address\",\"identifier\":\"0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045\",\"name\":\"Vitalik Buterin\"} | 1700000000",
    "signature": "0x...",
    "timestamp": 1700000000
  },
  "issuer": {
    "address": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
    "verified": true,
    "entityType": "individual"
  }
}
```

## Security Considerations

### Signature Replay

The `timestamp` field in the signature object provides replay attack resistance. Verifiers SHOULD reject signatures with timestamps older than a configurable staleness window (RECOMMENDED: 30 days for off-chain verification; no expiry for on-chain anchored resources).

### Address Encoding

EVM addresses MUST be validated against EIP-55 checksum encoding. Parsers MUST reject addresses that fail checksum validation to prevent homograph-style address substitution.

### Metadata Injection

The `resource.metadata` field is freeform. Implementations MUST sanitize metadata before rendering in any UI context to prevent JSON injection or XSS attacks.

### Schema Validation

Parsers MUST reject files that fail schema validation (missing required fields, invalid type values, malformed identifiers) rather than silently ignoring invalid data. See [02-resource-registry] for on-chain resource ID computation.
