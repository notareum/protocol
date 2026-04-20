# 02 -- Resource Registry

## Abstract

This document specifies the Notareum Resource Registry: the on-chain system for registering, identifying, and aliasing blockchain resources. The registry provides a deterministic resource ID scheme, six resource types, and a human-readable alias system.

## Motivation

On-chain registration of resources provides a trust anchor: once a resource is anchored with a `resourceId`, any party can independently verify the mapping between a raw identifier (address, hash, CID) and its registry record. Aliases provide ENS-like usability for the Notareum namespace.

## Specification

### Resource ID Computation

Every resource is identified by a deterministic `bytes32` resource ID computed as:

```
resourceId = keccak256(abi.encodePacked(uint8(resourceType), uint256(chainId), bytes(identifier)))
```

Where:
- `resourceType`: the `uint8` enum value of the `ResourceType` (0-5)
- `chainId`: the `uint256` chain ID from the `.nota` file's `chain.chainId` field
- `identifier`: the UTF-8 encoded bytes of the `resource.identifier` string

This computation MUST be used identically in off-chain SDKs and on-chain contracts. See [01-nota-format] for identifier encoding rules.

**TypeScript reference implementation**:

```typescript
import { keccak256, solidityPacked } from "ethers";

function computeResourceId(
  resourceType: number,  // uint8 enum value
  chainId: bigint,
  identifier: string     // raw UTF-8 identifier
): string {
  return keccak256(
    solidityPacked(
      ["uint8", "uint256", "bytes"],
      [resourceType, chainId, Buffer.from(identifier, "utf8")]
    )
  );
}
```

### Resource Types

The registry supports exactly six resource types, defined as the `ResourceType` enum in `NotareumNotaRegistry`:

| Enum Name | Integer Value | `.nota` type string | Description |
|---|---|---|---|
| `ADDRESS` | 0 | `"address"` | Wallet addresses |
| `TRANSACTION` | 1 | `"transaction"` | Transaction hashes and payment requests |
| `CONTRACT` | 2 | `"contract"` | Smart contract addresses |
| `IPFS` | 3 | `"ipfs"` | IPFS content identifiers |
| `NFT` | 4 | `"nft"` | Non-fungible tokens |
| `METADATA` | 5 | `"metadata"` | Arbitrary structured data and credentials |

Implementations MUST reject resource types outside this enumeration.

### Verification Status

Resources transition through the following status states (the `VerificationStatus` enum):

| Enum Name | Value | Description |
|---|---|---|
| `UNVERIFIED` | 0 | Registered but not verified |
| `PENDING` | 1 | Verification request submitted; awaiting quorum |
| `VERIFIED` | 2 | Verification consensus reached |
| `DISPUTED` | 3 | Under governance review |
| `REVOKED` | 4 | Previously verified; now revoked |

Only the `NotareumVerificationEngine` (via the `ROLE_OPERATOR` access role) MAY change verification status on behalf of the verification workflow. Resource owners MAY revoke their own resources directly.

### Verification Level

| Enum Name | Value | Description |
|---|---|---|
| `BASIC` | 0 | Standard 3-validator quorum |
| `ENHANCED` | 1 | High-value 7-validator quorum |
| `INSTITUTIONAL` | 2 | Critical 15-validator quorum |

See [03-verification] for complete quorum rules.

### Registration

To register a resource, a caller invokes:

```
register(
  ResourceType resourceType,
  uint256 chainId,
  bytes calldata identifier,
  bytes32 proofHash,
  string calldata alias_
)
```

**Rules**:
- `identifier` MUST NOT be empty.
- Each `(resourceType, chainId, identifier)` triple MUST be unique; duplicate registrations MUST be rejected with `ResourceAlreadyExists`.
- The caller becomes the `owner` of the resource.
- `proofHash` is a `bytes32` commitment to off-chain proof material; it MAY be `bytes32(0)` at registration time and updated later.
- If `alias_` is non-empty, alias registration is attempted atomically with registration.
- New resources are assigned `verificationStatus = UNVERIFIED` and `verificationLevel = BASIC`.

### Alias System

Aliases are human-readable strings (e.g., `"alice.nota"`) that map to a resource ID. They provide ENS-like usability within the Notareum namespace.

**Rules**:
- An alias MUST be globally unique across all resources.
- Each resource MAY have at most one alias.
- Registering an alias costs `aliasFee` NOTA, transferred to the `feeCollector` address.
- Aliases are permanent: once registered they cannot be transferred or deleted.
- Alias strings SHOULD follow the pattern `<name>.nota` but the registry does not enforce a suffix.

### Resource Lifecycle

```
UNVERIFIED --> PENDING (requestVerification called)
PENDING --> VERIFIED (quorum approved)
PENDING --> UNVERIFIED (quorum rejected)
VERIFIED --> DISPUTED (dispute submitted)
DISPUTED --> VERIFIED (dispute resolved innocent)
DISPUTED --> REVOKED (dispute resolved guilty, or governance action)
* --> REVOKED (owner calls revokeResource)
```

### NotaResource Struct

The on-chain record for each resource:

```solidity
struct NotaResource {
  ResourceType resourceType;
  uint256 chainId;
  bytes identifier;
  bytes32 proofHash;
  address owner;
  VerificationStatus verificationStatus;
  VerificationLevel verificationLevel;
  string alias_;
  uint256 registeredAt;
  uint256 updatedAt;
}
```

`registeredAt` is set at registration time and never changes. `updatedAt` is updated on every status change or proof hash update.

## Security Considerations

### Identifier Uniqueness

The resource ID is derived solely from `(resourceType, chainId, identifier)`. Two resources with the same identifier but different chain IDs MUST produce different resource IDs and are treated as distinct resources. Callers MUST supply the correct chain ID to avoid registration under the wrong chain context.

### Alias Squatting

Aliases are first-come, first-served. The protocol does not adjudicate trademark or identity disputes over alias strings. High-value aliases (e.g., `"ethereum.nota"`) should be expected to be claimed early. Implementations MUST NOT present an alias as authoritative identity without also verifying the underlying resource's verification status.

### Ownership Transfer

Resource ownership is not transferable in v1.0. The `owner` field is set at registration and cannot be changed. This prevents hostile takeovers of verified resources. Future versions MAY add ownership transfer with appropriate escrow mechanisms.
