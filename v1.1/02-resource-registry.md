# 02 -- Resource Registry

## Abstract

This document specifies the Notareum Resource Registry as of v1.1: the on-chain record of every `.nota` file and of the resources those files describe. It defines the two identifiers (`notaId` and `resourceId`), the record structure, the status lifecycle, succession, the canonical file for a resource, and the alias system.

## Motivation

The v1.0 registry was keyed by resource and filled by an optional `register()` call. v1.1 makes minting the only way to create a file ([10-conformance-gate]), so the registry now holds one record per file. That changes what the registry has to answer:

- **Is this file real?** A record exists for its `notaId`.
- **Which file speaks for this resource?** Several issuers may mint files about the same contract or address. The registry designates at most one as canonical: the one that has been socially verified ([03-verification]).
- **What is the current version?** Content is immutable once minted, so an issuer who needs to change a name or description mints a successor. The registry tracks the chain of versions.

Keying by file also removes the v1.0 squatting problem, where the first account to register a resource owned its record permanently. In v1.1 a competing claim does not block anyone; it is simply another unverified file.

## Specification

### Identifiers

| Identifier | Identifies | Computation |
|---|---|---|
| `notaId` | One minted file | EIP-712 digest of the content layer under the registry's domain ([01-nota-format]) |
| `resourceId` | One blockchain resource | `keccak256(abi.encodePacked(uint8(resourceType), uint256(chainId), bytes(identifier)))` |

`resourceId` is unchanged from v1.0. `resourceType` is the `uint8` type ID, `chainId` is `chain.chainId`, and `identifier` is the UTF-8 bytes of `resource.identifier`. Because v1.1 fixes one valid spelling per identifier ([10-conformance-gate]), a resource has exactly one `resourceId`.

```typescript
import { keccak256, solidityPacked, toUtf8Bytes } from "ethers";

function computeResourceId(resourceType: number, chainId: bigint, identifier: string): string {
  return keccak256(
    solidityPacked(["uint8", "uint256", "bytes"], [resourceType, chainId, toUtf8Bytes(identifier)])
  );
}
```

### Resource Types

The six well-known types and the governance-managed type registry are unchanged from v1.0:

| Constant | ID | `.nota` type name | Description |
|---|---|---|---|
| `TYPE_ADDRESS` | 0 | `address` | Wallet addresses |
| `TYPE_TRANSACTION` | 1 | `transaction` | Transaction hashes and payment requests |
| `TYPE_CONTRACT` | 2 | `contract` | Smart contract addresses |
| `TYPE_IPFS` | 3 | `ipfs` | IPFS content identifiers |
| `TYPE_NFT` | 4 | `nft` | Non-fungible tokens |
| `TYPE_METADATA` | 5 | `metadata` | Arbitrary structured data and credentials |

```solidity
mapping(uint8 => bool) public validResourceTypes;
mapping(uint8 => string) public resourceTypeNames;
mapping(bytes32 => uint8) public resourceTypeIdByName; // keccak256(name) => typeId + 1; 0 if unknown

function addResourceType(uint8 typeId, string calldata name) external restricted;
function removeResourceType(uint8 typeId) external restricted;
```

The content layer names its type as a string. `resourceTypeIdByName` is new in v1.1 and lets the gate resolve that name on-chain. Because it stores `typeId + 1`, type ID 255 cannot be used: valid type IDs are 0 through 254. Type names in the registry are lowercase from v1.1 onward and MUST match `[a-z0-9-]{1,32}`.

### Status

```solidity
enum NotaStatus { REGISTERED, PENDING, VERIFIED, DISPUTED, REVOKED, SUPERSEDED }
```

| Name | Value | Meaning |
|---|---|---|
| `REGISTERED` | 0 | Minted. Passed the Conformance Gate. Not socially verified. |
| `PENDING` | 1 | A social verification request is open. |
| `VERIFIED` | 2 | Socially verified: validator consensus reached. |
| `DISPUTED` | 3 | A content report is open against the file. |
| `REVOKED` | 4 | Revoked by the issuer or by an upheld report. Terminal. |
| `SUPERSEDED` | 5 | Replaced by a successor from the same issuer. Terminal. |

`REGISTERED` replaces v1.0's `UNVERIFIED` and keeps its value. `SUPERSEDED` is appended so existing values do not move. There is no status for an unminted file because an unminted file is not a `.nota` file.

Verification levels are unchanged: `BASIC` (0), `ENHANCED` (1), `INSTITUTIONAL` (2). See [03-verification].

### Records

```solidity
struct NotaRecord {
  bytes32 resourceId;
  address issuer;
  bytes32 metadataHash;
  bytes32 supersedes;
  bytes32 supersededBy;
  NotaStatus status;
  VerificationLevel level;
  ControlProof controlProof;
  uint16 ruleset;
  uint64 mintedAt;
  uint64 expiresAt;
  uint64 updatedAt;
}

struct ResourceInfo {
  uint8 resourceType;
  uint256 chainId;
  bytes identifier;
  bytes32 canonical; // notaId of the VERIFIED file for this resource, or zero
}
```

A `NotaRecord` is written by `mint`. A `ResourceInfo` is written the first time any file is minted for a resource. The record does not store names or descriptions; `notaId` commits to them and the `NotaMinted` event carries them.

`issuer` is fixed at mint and cannot be transferred.

### Minting

`mint(nota, metadata, signature)` is specified in [10-conformance-gate]. It replaces v1.0's `register()`, `updateResource()`, and `proofHash`, all of which are removed. A new record has status `REGISTERED` and level `BASIC`.

### Head and Canonical Pointers

```solidity
function headOf(bytes32 resourceId, address issuer) external view returns (bytes32 notaId);
function canonicalOf(bytes32 resourceId) external view returns (bytes32 notaId);
```

- **Head.** An issuer has at most one open file per resource. `headOf` returns it. A file is *open* while its status is `REGISTERED`, `PENDING`, `VERIFIED`, or `DISPUTED`, whether or not it has expired. A file is *live* when it is open and has not expired.
- **Canonical.** A resource has one canonical slot, held by at most one file. `canonicalOf` returns the holder while it is `VERIFIED` and unexpired, and zero otherwise. See [The Canonical Slot](#the-canonical-slot).

### Succession

To change anything in a minted file, the issuer mints a successor whose `supersedes` names the current head (gate rule G11):

- If the issuer has a head for the resource, `supersedes` MUST equal it, and the head's status MUST be `REGISTERED` or `VERIFIED`. A file that is `PENDING` or `DISPUTED` cannot be superseded until that process ends.
- If the issuer has no head, `supersedes` MUST be zero.

On a successful mint the successor becomes the head, and the predecessor's `supersededBy` is set. What happens to the predecessor's status depends on what it was:

| Predecessor status | Effect |
|---|---|
| `REGISTERED` | Becomes `SUPERSEDED` immediately. |
| `VERIFIED` | Stays `VERIFIED` and canonical until the successor is itself verified. At that moment the predecessor becomes `SUPERSEDED` and the canonical pointer moves. |

Verification attaches to specific content, so a successor starts at `REGISTERED` and is verified on its own. The second row means an issuer does not lose a verified standing by correcting a description; the resource keeps a canonical file throughout.

Readers that open a `VERIFIED` file with a non-zero `supersededBy` SHOULD tell the user that a newer version exists and is awaiting verification.

### The Canonical Slot

Each resource has one canonical slot. These rules settle the cases in which two files could contend for it.

- **Taking the slot.** A file takes the slot when `setVerified` moves it from `PENDING` to `VERIFIED`. If the slot is held by an unexpired file of another issuer, `setVerified` MUST revert with `CanonicalSlotTaken`.
- **Concurrent requests.** While the slot is free, requests from different issuers for the same resource MAY be open at the same time. The first to be approved takes the slot. The Verification Engine settles the other as not verified ([03-verification]).
- **Holder under report.** While the holder is `DISPUTED`, `canonicalOf` returns zero and the slot stays reserved: no other issuer can open a request until the report ends. If the report is rejected or dismissed, the holder is `VERIFIED` and canonical again. If it is upheld, the slot is released.
- **Expired holder.** An expired holder no longer reserves the slot. `canonicalOf` returns zero, and another issuer's file MAY take the slot. The displaced file keeps the status `VERIFIED`, because no status describes it. "At most one `VERIFIED` file per resource" therefore holds for unexpired files only; readers warn on any expired file.
- **Successor verified during a report.** If an issuer's successor is verified while their earlier file is `DISPUTED`, the slot moves to the successor at once. If the report is then rejected or dismissed, the earlier file becomes `SUPERSEDED`, not `VERIFIED`.
- **Revoking a successor.** If an issuer revokes their head while their earlier `VERIFIED` file still holds the slot, the earlier file becomes the head again and its `supersededBy` is cleared. Otherwise the issuer would hold a canonical file that neither `headOf` nor their alias could find.

### Aliases

An alias is a name such as `alice.nota`, bound to a pair `(resourceId, issuer)`.

```solidity
function resolveAlias(string calldata alias_) external view returns (bytes32 notaId);
function aliasInfo(string calldata alias_) external view returns (bytes32 resourceId, address owner);
```

- An alias is registered by minting a file whose `resource.alias` is non-empty. If the alias is unbound, `aliasFee` NOTA is collected from `msg.sender` and the alias is bound to the file's resource and issuer.
- If the alias is already bound to the same `(resourceId, issuer)`, the mint succeeds and no fee is charged. Successors therefore keep their alias.
- If the alias is bound to anything else, the mint reverts with `ConformanceFailed(13)` ([10-conformance-gate]).
- An alias MUST match `[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.nota` (gate rule G5). v1.0 recommended the suffix; v1.1 enforces it, and restricts the label to lowercase ASCII so that two aliases cannot look alike.
- An `(resourceId, issuer)` pair has at most one alias. Aliases are permanent and not transferable.
- `resolveAlias` returns `headOf(resourceId, owner)`.

The separate `registerAlias()` call of v1.0 is removed. An issuer adds an alias to an existing file by minting a successor that carries it.

### Lifecycle

```
(draft)     --> REGISTERED   mint passes the Conformance Gate
REGISTERED  --> PENDING      requestVerification
PENDING     --> VERIFIED     quorum approves
PENDING     --> REGISTERED   quorum rejects, or the request expires
REGISTERED  --> DISPUTED     content report opened
VERIFIED    --> DISPUTED     content report opened
DISPUTED    --> (prior)      report rejected or dismissed
DISPUTED    --> REVOKED      report upheld
REGISTERED  --> SUPERSEDED   successor minted
VERIFIED    --> SUPERSEDED   successor verified
REGISTERED, VERIFIED --> REVOKED            issuer calls revoke
```

Status changes other than mint, succession, and issuer revocation are made through `setStatus(notaId, status)`, restricted to `ROLE_OPERATOR` (held by `NotareumVerificationEngine` and `NotareumSlashingManager`). The one exception is the transition from `PENDING` to `VERIFIED`, which carries a level: it is made through `setVerified(notaId, level)`, which records the level and sets the canonical pointer. `setStatus` refuses that transition.

The registry records the status a file was disputed from. A rejected or dismissed report restores exactly that status, and `setStatus` MUST refuse any other, with the one exception given under [The Canonical Slot](#the-canonical-slot).

### Revocation and Expiry

```solidity
function revoke(bytes32 notaId) external; // issuer only
function isLive(bytes32 notaId) external view returns (bool);
```

The issuer MAY revoke a file whose status is `REGISTERED` or `VERIFIED`. A file that is `PENDING` or `DISPUTED` cannot be revoked until that process ends. Revoking a canonical file clears the canonical pointer. A revoked record remains in the registry permanently.

Expiry is not a status. A file whose `expiresAt` is non-zero and has passed is treated as not live: `isLive` returns `false`, it cannot be submitted for verification, and it cannot be canonical. It remains the issuer's head, so a successor MUST still name it in `supersedes`. Readers MUST warn on an expired file ([01-nota-format]).

### Views

```solidity
function getNota(bytes32 notaId) external view returns (NotaRecord memory);
function getResource(bytes32 resourceId) external view returns (ResourceInfo memory);
function computeResourceId(uint8 resourceType, uint256 chainId, bytes calldata identifier)
  external pure returns (bytes32);
function hashNota(Nota calldata nota) external view returns (bytes32 notaId);
```

`getResource` gives other contracts on-chain access to an identifier. A contract that pays `alice.nota` resolves the alias to a file, reads the file's `resourceId`, and reads the identifier from `ResourceInfo`. Such a contract MUST check the file's status itself.

### Restricted Functions

| Function | Role |
|---|---|
| `setStatus(bytes32, NotaStatus)` | `ROLE_OPERATOR` |
| `setVerified(bytes32, VerificationLevel)` | `ROLE_OPERATOR` |
| `setConformanceGate(address)` | `ROLE_GATE_ADMIN`, with a 7-day execution delay ([07-governance]) |
| `setMintFee(uint256)`, `setAliasFee(uint256)`, `setFeeCollector(address)` | `ROLE_PROTOCOL_ADMIN` |
| `setMaxMetadataBytes(uint32)` | `ROLE_PROTOCOL_ADMIN` |
| `addResourceType`, `removeResourceType` | `ROLE_PROTOCOL_ADMIN` |
| `denyResource`, `denyIssuer` (add only) | `ROLE_SLASHING_ARBITRATOR` |
| `setDenied`, `setIssuerDenied` (add and remove) | `ROLE_PROTOCOL_ADMIN` |
| `pause`, `unpause` | `ROLE_PAUSER` |
| `upgradeToAndCall(address, bytes)` | `ROLE_UPGRADER`, with a 7-day execution delay ([07-governance]) |

## Security Considerations

### Competing Claims

Anyone can mint a file about any resource. For resources whose control the gate cannot establish, this is by design, and it means the existence of a file says nothing about who controls the resource. Three signals do: `controlProof` is `SELF`, the file is `VERIFIED`, or the file is canonical for its resource. Readers MUST NOT present a `REGISTERED`, `CLAIMED` file as speaking for the resource.

### Displacing a Wrong Canonical File

`requestVerification` is refused for a resource whose canonical slot is held by a different issuer ([03-verification]). A rightful issuer who finds the canonical slot occupied files a content report against the occupying file ([05-slashing]). If the report is upheld, the file is revoked, the slot is cleared, and the validators who approved it are open to dispute.

### Alias Squatting

Aliases are first come, first served, as in v1.0. The lowercase-ASCII rule removes look-alike aliases but not opportunistic ones. An alias is not an identity: readers MUST show the status of the file an alias resolves to and MUST NOT treat resolution as verification.

### Issuer Key Loss

`issuer` cannot be transferred. An issuer who loses their key can no longer supersede or revoke their files, and the files stay as they are. Organizations SHOULD mint from a contract account on the registry chain so that signing authority can be rotated behind a stable address.

### Registry Growth

Every file is a record. Record size is fixed and small, and content lives in logs, but the registry grows without bound. Gas cost and `mintFee` are the only controls on growth in v1.1.
