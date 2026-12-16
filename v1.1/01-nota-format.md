# 01 -- .nota File Format

## Abstract

This document specifies the `.nota` file format, version 1.1: a binary container, structured in the manner of PDF (header, numbered objects, cross-reference table, trailer, append-only revisions), that carries a JSON content layer describing a blockchain resource together with the proof that the content was minted through the Notareum registry. The container replaces the bare JSON document of v1.0. JSON remains the content layer.

## Motivation

A v1.0 `.nota` file was a JSON document with a `.nota` extension. That was enough to prototype with, and it has four structural problems:

1. **It is not a file type.** Nothing distinguishes a `.nota` file from any other JSON text. Operating systems, mail gateways, and scanners cannot identify it, and a renamed `.json` is indistinguishable from the real thing.
2. **Mutable and immutable data share one object.** The signed resource, the unsigned `verification` block, and the self-asserted `issuer.verified` flag sat side by side. Anyone could edit `"status": "verified"` in a text editor without invalidating the signature.
3. **The signature covered only part of the file.** The canonical message was built from the `resource` object alone, so `type` and `chain` (which decide what the identifier means) were outside it.
4. **There was nowhere to put proofs.** Registry receipts and social verification results accumulate over a file's life. A flat JSON object has no way to add them without rewriting signed bytes.

PDF solved the same class of problems for documents: a magic header that identifies the type, typed objects, an index for random access, and incremental updates that append new state without touching what was signed. v1.1 adopts that architecture.

It deliberately does not adopt PDF's syntax or its feature set. PDF's text-based grammar admits more than one reading of the same bytes, and that ambiguity is the root of the published signature-spoofing and shadow attacks against signed PDFs. PDF also embeds scripts, external references, and arbitrary files. A `.nota` file has exactly one valid byte representation, a fixed set of object types, and no active content of any kind.

## Specification

### File Type Identification

| Property | Value |
|---|---|
| File extension | `.nota` |
| Media type | `application/vnd.notareum.nota` |
| Magic number | `89 4E 4F 54 41 0D 0A 1A 0A` at offset 0 |
| Apple UTI | `com.notareum.nota` (conforms to `public.data`) |
| Legacy media type | `application/vnd.notareum.nota+json` (v1.0 JSON documents only) |

#### Media Type

`application/vnd.notareum.nota` is in the vendor tree of [RFC 6838](https://www.rfc-editor.org/rfc/rfc6838). It has no parameters. The registration application is [`media-type/iana-registration.md`](media-type/iana-registration.md); it was submitted to IANA on 2026-12-15 and is awaiting review. [`media-type/`](media-type/) also holds definitions for web servers and operating systems.

An Internet-Draft in [`internet-draft/`](internet-draft/) asks for the unprefixed name `application/nota`. That name is not registered, and files MUST NOT be labelled with it until it is.

- A sender that labels a `.nota` file, in an HTTP `Content-Type` field or a mail attachment, SHOULD use this type. It MUST NOT use it for a draft or for a v1.0 document.
- An HTTP server SHOULD send `X-Content-Type-Options: nosniff` with the file.
- A label is a hint. A reader MUST identify a file by its magic number and apply every rule in [Reading a File](#reading-a-file), whatever media type or extension the file arrived with.
- A reader SHOULD NOT refuse a file only because it was labelled `application/octet-stream`. Servers and mail systems that do not know the type use that label.

### Conventions

- All integers are unsigned and big-endian.
- `CRC-32` is the IEEE 802.3 polynomial (as used by PNG and zlib).
- `keccak256` is Keccak-256 as used by the EVM.
- "Canonical JSON" means the RFC 8785 JSON Canonicalization Scheme (JCS) serialization, UTF-8 encoded, with no byte order mark. Duplicate member names MUST NOT appear.
- Offsets are absolute byte offsets from the start of the file.
- In JSON payloads a 32-byte value is `0x` followed by 64 lowercase hex digits, a signature is `0x` followed by lowercase hex digits, and an address carries its EIP-55 checksum. Each value has one spelling, which byte-identical reconstruction depends on.

### Container Layout

A `.nota` file is a header followed by one or more **revisions**. Revision 0 is the **minted body**. Every later revision is an **annex**. Each revision is a run of objects, then a cross-reference object, then a fixed-size trailer.

```
+--------------------------------------------------+ offset 0
| Header (16 bytes)                                |
+--------------------------------------------------+ offset 16
| Revision 0 -- minted body (immutable)            |
|   CONT #1   content layer        (JSON)          |
|   META #2   metadata, optional   (JSON)          |
|   SIGN #3   issuer signature     (JSON)          |
|   RCPT #4   registry receipt     (JSON)          |
|   XREF #5   cross-reference table                |
|   Trailer (64 bytes)                             |
+--------------------------------------------------+
| Revision 1 -- annex (append-only, optional)      |
|   STAT objects                                   |
|   XREF                                           |
|   Trailer (64 bytes)                             |
+--------------------------------------------------+
| ... further annexes ...                          |
+--------------------------------------------------+ end of file
```

#### Header

| Offset | Size | Field | Value |
|---|---|---|---|
| 0 | 9 | `magic` | `89 4E 4F 54 41 0D 0A 1A 0A` |
| 9 | 1 | `versionMajor` | `0x01` |
| 10 | 1 | `versionMinor` | `0x01` |
| 11 | 1 | `flags` | `0x00`. All bits are reserved and MUST be zero. |
| 12 | 4 | `headerCrc` | CRC-32 of bytes 0 through 11 |

The magic number follows PNG's design. The leading `0x89` has its high bit set, so the file is never mistaken for text and a 7-bit channel that strips the bit is detected. `NOTA` makes the type visible in a hex dump. `0D 0A` detects CRLF-to-LF conversion, `1A` halts display under legacy `type`, and the final `0A` detects LF-to-CRLF conversion.

A reader MUST reject a file whose `versionMajor` it does not implement. A reader that implements major version 1 MUST accept any `versionMinor` and apply the object-type rules below to anything it does not recognize.

#### Objects

Every object has the same framing:

| Size | Field | Description |
|---|---|---|
| 4 | `type` | Four ASCII letters (the object type) |
| 4 | `number` | Object number, unique within the file |
| 4 | `length` | Payload length in bytes |
| `length` | `payload` | Type-specific payload |
| 4 | `crc` | CRC-32 over `type`, `number`, `length`, and `payload` |

Object numbers MUST strictly increase in file order. They are never reused: an annex cannot redefine, replace, or shadow an earlier object. This is the structural defense against the incremental-update attacks that affect signed PDFs.

The case of the first letter of `type` carries meaning, as in PNG:

- **Uppercase first letter: critical.** A reader that does not recognize a critical type MUST reject the file.
- **Lowercase first letter: ancillary.** A reader that does not recognize an ancillary type MUST ignore the object. Ancillary objects MUST NOT appear in revision 0.

#### Object Types

| Type | Name | Revision | Count | Payload |
|---|---|---|---|---|
| `CONT` | Content layer | 0 | exactly 1 | Canonical JSON. See [Content Layer](#content-layer). |
| `META` | Metadata | 0 | 0 or 1 | Canonical JSON object. See [Metadata](#metadata). |
| `SIGN` | Issuer signature | 0 | exactly 1 | Canonical JSON. See [Signature](#signature). |
| `RCPT` | Registry receipt | 0 | exactly 1 | Canonical JSON. See [Registry Receipt](#registry-receipt). |
| `STAT` | Status snapshot | 1 and later | any | Canonical JSON. See [Annex Objects](#annex-objects). |
| `XREF` | Cross-reference table | every | exactly 1 per revision | Binary. See [Cross-Reference Table](#cross-reference-table). |

`VIEW` (presentation layer) and `ATCH` (attachments) are reserved for future versions and MUST NOT appear in a v1.1 file.

#### Revision 0: The Minted Body

Revision 0 MUST contain, in this order and with these object numbers: `CONT` #1, `META` #2 (if present), `SIGN` #3, `RCPT` #4, `XREF` #5. When there is no metadata, number 2 is left unused. The first object MUST begin at offset 16.

Every byte of revision 0 is determined by the mint transaction ([10-conformance-gate]). Two conforming implementations that build the file for the same mint MUST produce byte-identical output. A file with no `RCPT` is not a `.nota` file: content that has not been minted is a draft, and drafts MUST NOT be written with the `.nota` extension or distributed as `.nota` files.

#### Annex Revisions

An annex appends state that was produced after minting: social verification results and status changes. An annex MUST NOT contain `CONT`, `META`, `SIGN`, or `RCPT`. Object numbers continue from the highest number already in the file, increasing by exactly 1 per object, the `XREF` included. An annex MUST contain at least one object besides its `XREF`.

Annex objects are cached snapshots of registry state, not proofs. See [Trust Rules for Readers](#trust-rules-for-readers).

#### Cross-Reference Table

The `XREF` payload lists the other objects of its revision, in file order:

| Size | Field |
|---|---|
| 4 | `count` |
| 16 x `count` | Entries: `type` (4), `number` (4), `offset` (4), `length` (4) |

`offset` is the absolute offset of the object's `type` field. `length` is its payload length. The `XREF` object does not list itself. It MUST be the last object of its revision, immediately followed by the trailer.

#### Trailer

Each revision ends with a 64-byte trailer:

| Offset in trailer | Size | Field | Description |
|---|---|---|---|
| 0 | 4 | `tag` | ASCII `TRLR` |
| 4 | 4 | `revision` | Revision number, starting at 0 and increasing by 1 |
| 8 | 4 | `xrefOffset` | Offset of this revision's `XREF` object |
| 12 | 4 | `prevTrailer` | Offset of the previous revision's trailer. 0 in revision 0. |
| 16 | 4 | `size` | File length in bytes through the end of this trailer |
| 20 | 32 | `digest` | `keccak256` of every file byte before this trailer |
| 52 | 4 | `trailerCrc` | CRC-32 of trailer bytes 0 through 51 |
| 56 | 8 | `eof` | ASCII `NOTAEOF` followed by `0A` |

The file MUST end with the trailer of its last revision. No bytes may follow it.

### Reading a File

A reader locates the final 64 bytes, validates that trailer, follows `xrefOffset` to enumerate the revision's objects, and follows `prevTrailer` back until it reaches revision 0. A reader that needs only the minted body MAY instead read forward from offset 16.

A reader MUST reject the file if any of the following holds:

- The magic number, any CRC, or any trailer `digest` or `size` does not match, or a header `flags` bit is set.
- Any byte of the file belongs to no structure (gaps, padding, or trailing data), or any two structures overlap.
- Object numbers are duplicated or out of order, or an `XREF` entry disagrees with the object it points to.
- A critical object type is unknown, an object appears in a revision it is not permitted in, or a required object is missing or duplicated.
- A JSON payload is not canonical JSON, or violates the Content Safety Rules in [10-conformance-gate].
- The content, the metadata, or the receipt breaks a rule listed under "Rules Enforced by Readers" in [10-conformance-gate].
- A `CONT`, `SIGN`, `RCPT`, or `STAT` payload lacks a member this specification requires or contains one it does not define.
- The file exceeds the limits in [Size Limits](#size-limits).

The Content Safety Rules apply to the raw bytes of every JSON payload, member names included. In every JSON payload the only escape sequences permitted are `\"` and `\\`.

There is no lenient mode. A reader MUST NOT attempt to repair or partially load a malformed file.

### Content Layer

The `CONT` payload is a JSON object. It is the complete, immutable statement the issuer signed and the registry accepted. Every member is REQUIRED; a member that does not apply is present with its empty value (`""`, `0`, or the zero hash). There are no implicit defaults.

```json
{
  "version": "1.1",
  "type": "address",
  "chain": {
    "name": "ethereum",
    "chainId": 1,
    "network": "mainnet"
  },
  "resource": {
    "identifier": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
    "name": "Example Treasury",
    "alias": "example-treasury.nota",
    "description": "Example receive address for the v1.1 container test vector"
  },
  "issuer": {
    "account": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
    "name": "Example Labs",
    "entityType": "organization"
  },
  "metadataHash": "0xfec7845fe0e94f248568afe4d26e53b1c6cfbd643d12afdad01a8f6481a68604",
  "supersedes": "0x0000000000000000000000000000000000000000000000000000000000000000",
  "issuedAt": 1795564800,
  "expiresAt": 0
}
```

The example is formatted for reading. The stored payload is the canonical JSON serialization: members sorted, no insignificant whitespace.

#### Field Definitions

| Field | JSON type | Limit | Description |
|---|---|---|---|
| `version` | string | | Content schema version. MUST be `"1.1"`. |
| `type` | string | 32 bytes | Resource type name registered in the registry ([02-resource-registry]). |
| `chain.name` | string | 32 bytes | Canonical chain name, lowercase (`"ethereum"`, `"bitcoin"`, `"solana"`, ...). |
| `chain.chainId` | integer | 2^53 - 1 | EIP-155 chain ID of the resource's chain. `0` for chains without one. |
| `chain.network` | string | 16 bytes | `"mainnet"`, `"testnet"`, or `"devnet"`. |
| `resource.identifier` | string | 256 bytes | The resource identifier. Format depends on `type`; see [10-conformance-gate]. |
| `resource.name` | string | 64 bytes | Human-readable name. MAY be empty. |
| `resource.alias` | string | 68 bytes | Alias to register with the mint, e.g. `"alice.nota"`. MAY be empty. |
| `resource.description` | string | 512 bytes | Free-form description. MAY be empty. |
| `issuer.account` | string | | EIP-55 address of the account that signs the content and owns the registry record. |
| `issuer.name` | string | 64 bytes | Human-readable issuer name. MAY be empty. |
| `issuer.entityType` | string | | `""`, `"individual"`, or `"organization"`. |
| `metadataHash` | string | | `keccak256` of the `META` payload as `0x` plus 64 lowercase hex digits. The zero hash when there is no metadata. |
| `supersedes` | string | | `notaId` of the file this one replaces, or the zero hash. |
| `issuedAt` | integer | 2^53 - 1 | Unix time in seconds at which the issuer signed. |
| `expiresAt` | integer | 2^53 - 1 | Unix time in seconds after which the file is no longer valid. `0` for no expiry. |

Limits are in UTF-8 bytes. The rules for the characters in every string, the grammar of identifiers and aliases, and the rules for display strings are specified in [10-conformance-gate]. They apply to readers as well as to the on-chain gate.

#### Changes from the v1.0 Schema

| v1.0 | v1.1 |
|---|---|
| `resource.metadata` | Moved to the `META` object and bound by `metadataHash`. |
| `verification` | Removed from the content. Status lives in the registry; a snapshot MAY be cached in a `STAT` annex. |
| `signature` | Moved to the `SIGN` object. Signing is EIP-712 over the whole content. |
| `issuer.address` | Renamed `issuer.account`. It is always the signer and the record owner. |
| `issuer.verified` | Removed. An issuer cannot assert its own verification. |
| (none) | Added `metadataHash`, `supersedes`, `issuedAt`, `expiresAt`. |
| Optional members omitted | All members present, with empty values where unused. |

#### Content Hash and `notaId`

The content layer is hashed as EIP-712 typed data. The JSON object is exactly the EIP-712 `message`, so no byte-level canonicalization is involved in computing the hash.

```
Nota(string version,string type,Chain chain,Resource resource,Issuer issuer,bytes32 metadataHash,bytes32 supersedes,uint64 issuedAt,uint64 expiresAt)
Chain(string name,uint256 chainId,string network)
Issuer(address account,string name,string entityType)
Resource(string identifier,string name,string alias,string description)
```

The EIP-712 domain is:

| Member | Value |
|---|---|
| `name` | `"Notareum"` |
| `version` | `"1.1"` |
| `chainId` | Chain ID of the chain the registry is deployed on |
| `verifyingContract` | Address of `NotareumNotaRegistry` |

```
notaId = keccak256(0x1901 || domainSeparator || hashStruct(Nota))
```

`notaId` is the file's identity in the registry. Because the domain names the registry deployment, a signed mint request cannot be replayed against a different registry or chain. Because `metadataHash` is a member of `Nota`, `notaId` commits to the metadata as well.

`notaId` identifies a file. `resourceId` ([02-resource-registry]) identifies the resource the file describes. Several files MAY describe the same resource.

### Metadata

The optional `META` payload is a canonical JSON object of type-specific metadata, with the same shapes as v1.0 (`ens`, `tags`, `abi`, `tokenId`, and so on). Its size MUST NOT exceed 32,768 bytes.

The member name `controlProof` is reserved. When present it carries a native-chain proof that the resource's own key authorizes the issuer, for resources whose control the registry chain cannot check on its own:

```json
{
  "controlProof": {
    "algorithm": "EdDSA",
    "curve": "ed25519",
    "publicKey": "<native public key or address>",
    "message": "Notareum v1.1 control proof | resource: <resourceId> | issuer: <issuer.account>",
    "signature": "<native signature encoding>"
  }
}
```

Validators evaluate `controlProof` during verification ([03-verification]). The proof binds a resource to an issuer account, not to a single file, so it remains valid when the issuer supersedes the file.

### Signature

```json
{
  "scheme": "eip712-secp256k1",
  "signature": "0x<65 bytes: r, s, v>",
  "signer": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"
}
```

| Field | Description |
|---|---|
| `scheme` | `"eip712-secp256k1"` for an externally owned account. `"erc1271"` for a contract account on the registry chain. |
| `signature` | For `eip712-secp256k1`: the 65-byte ECDSA signature over `notaId` as `r`, `s`, `v`, with low `s` and `v` equal to 27 or 28. For `erc1271`: the bytes passed to `isValidSignature(notaId, signature)`, at most 4,096 bytes. |
| `signer` | MUST equal `issuer.account`. |

For `eip712-secp256k1`, readers MUST recover the signer from `signature` and `notaId` and reject the file on mismatch. For `erc1271`, the signature cannot be checked offline; readers rely on the registry record, which exists only if the gate's on-chain check passed.

Wallets present EIP-712 requests as structured fields. The issuer sees the type, chain, identifier, and name they are signing rather than an opaque string, which v1.0's EIP-191 message did not provide.

### Registry Receipt

```json
{
  "registry": { "chainId": 11155111, "address": "0x0000000000000000000000000000000000001101" },
  "notaId": "0x74820ee3bb5ccaf696c2792f648c4e4c931ea37415a3956c381592e00e42da95",
  "resourceId": "0x5e7876f6a775c7aa6499eeea02810c9278554263c4596e5d980d3ea9ce6739f1",
  "ruleset": 1,
  "controlProof": "self",
  "transactionHash": "0x...",
  "blockNumber": 7654321,
  "logIndex": 4,
  "mintedAt": 1795564812
}
```

| Field | Description |
|---|---|
| `registry` | The registry deployment that minted the file. `chainId` MUST be greater than 0. |
| `notaId` | MUST equal the value recomputed from `CONT` under this registry's domain. |
| `resourceId` | MUST equal the value recomputed from `type`, `chain.chainId`, and `resource.identifier`. |
| `ruleset` | Version of the Conformance Gate ruleset the content passed. |
| `controlProof` | `"self"` or `"claimed"`. See [10-conformance-gate]. |
| `transactionHash`, `blockNumber`, `logIndex` | Location of the `NotaMinted` event. |
| `mintedAt` | Timestamp of the block that included the mint. |

The receipt is a locator. It does not prove anything by itself; see the trust rules below.

### Annex Objects

A `STAT` object caches the registry status of the file as of a block:

```json
{
  "asOfBlock": 7660000,
  "asOfTime": 1795650000,
  "status": "verified",
  "level": "basic",
  "requestId": 42,
  "approvals": 3,
  "rejections": 0,
  "transactionHash": "0x..."
}
```

`status` is one of `"registered"`, `"pending"`, `"verified"`, `"disputed"`, `"revoked"`, `"superseded"`. `level`, `requestId`, `approvals`, `rejections`, and `transactionHash` describe the most recent resolved social verification request. When there is none, all five are empty (`""` or `0`); otherwise `level` and `transactionHash` MUST be set. A snapshot with status `"verified"` MUST describe a request.

When a file holds several snapshots, the one with the highest `asOfBlock` is current; on a tie, the later object in the file. A snapshot dated before the mint (`asOfBlock` below `RCPT.blockNumber`, or `asOfTime` below `mintedAt`) MUST be rejected.

### Trust Rules for Readers

A reader establishes trust in this order:

1. **Parse strictly.** Apply every rejection rule in [Reading a File](#reading-a-file).
2. **Recompute.** Derive `notaId` from `CONT`, check `metadataHash` against `META`, derive `resourceId`, and compare all three with `RCPT`.
3. **Check the signature** as described in [Signature](#signature).
4. **Check the registry deployment.** `RCPT.registry` MUST match a deployment in the reader's own pinned list of canonical registries. A reader MUST NOT query, or extend trust to, a registry address merely because a file names it.
5. **Confirm on-chain.** Call `getNota(notaId)` on the registry. The record MUST exist, and its `issuer` and `resourceId` MUST match the file. The record's status and level are authoritative.

Steps 1 through 4 work offline. They show that the file is well-formed, internally consistent, and signed by `issuer.account`. They do not show that it was minted: a receipt can be fabricated. Only step 5 does.

Readers MUST present one of the following states and MUST NOT present a stronger state than they have established:

| State | Condition | Presentation |
|---|---|---|
| Invalid | Any of steps 1 through 4 fails | Refuse to load. |
| Unconfirmed | Steps 1 through 4 pass; step 5 not performed | "Not confirmed". MUST NOT be shown as registered or socially verified, whatever the annexes say. |
| Registered | Record exists; status `REGISTERED` or `PENDING` | Registered. Not socially verified. |
| Socially verified | Status `VERIFIED` | Socially verified, with level. |
| Warning | Status `DISPUTED`, `REVOKED`, or `SUPERSEDED`; or `expiresAt` has passed | Prominent warning. MUST NOT be offered as a transaction destination without explicit user override. |

Step 5 is **registry verification**. It is available for every file, to anyone, at the cost of one read call. **Social verification** ([03-verification]) is the optional further stage in which staked validators attest to the file; `VERIFIED` is its outcome. A reader MUST NOT describe a file as verified, without qualification, on the strength of registry verification alone.

Annex snapshots let a reader show the last known state while offline, labelled with its `asOfTime`. They MUST NOT be treated as current, and a reader that has completed step 5 MUST prefer the registry.

### Writing an Annex

Any holder of a file MAY append an annex that records what the registry currently reports. Appending never alters earlier bytes, so the minted body keeps its `digest`. SDKs SHOULD append a `STAT` annex when social verification resolves and SHOULD collapse runs of stale snapshots by rewriting the file as revision 0 plus one fresh annex.

### Reference by URI

Because every file is on the registry, a file can be shared by reference where bytes are inconvenient (QR codes, NFC tags, chat messages):

```
nota:<registry-chain-id>/<notaId>
nota:<alias>
```

For example `nota:11155111/0x74820ee3...da95` or `nota:example-treasury.nota`. A reader resolves the reference against its pinned registry deployment and reconstructs revision 0 from the `NotaMinted` event ([10-conformance-gate]). An alias resolves to the head file of the issuer who holds the alias ([02-resource-registry]). The reader then establishes that file's status like any other; resolving an alias is not verification.

### Size Limits

| Item | Limit |
|---|---|
| Whole file | 65,536 bytes |
| `CONT` payload | 4,096 bytes |
| `META` payload | 32,768 bytes |
| Signature (`SIGN.signature`, decoded) | 4,096 bytes |
| JSON nesting depth (any payload) | 8, counting the top-level object as 1 |

Together these bound revision 0 at under 46 KB, so a minted body always fits within the file limit and more than 19 KB remains for annexes. A typical file is 1.2 to 2 KB. The 1,521-byte example below fits in a single binary-mode QR code.

### Legacy v1.0 Documents

A file whose first byte is `{` is a v1.0 JSON document, not a v1.1 file. Readers MAY import it as a draft: map its fields onto the v1.1 content layer, have the issuer sign, and mint. Readers MUST NOT present a v1.0 document as registered or verified on the strength of its embedded `verification` block.

### Worked Example

[`examples/address-registered.nota`](examples/address-registered.nota) is the content shown above, minted (with placeholder registry and transaction values) and nothing else. [`examples/address-verified.nota`](examples/address-verified.nota) is the same file with one `STAT` annex. Both are produced by [`examples/generate-example.mjs`](examples/generate-example.mjs), which also re-reads them from the trailer backwards.

| Revision | Structure | Offset | Size |
|---|---|---|---|
| | Header | 0 | 16 |
| 0 | `CONT` #1 | 16 | 616 + 16 |
| 0 | `META` #2 | 648 | 21 + 16 |
| 0 | `SIGN` #3 | 685 | 230 + 16 |
| 0 | `RCPT` #4 | 931 | 426 + 16 |
| 0 | `XREF` #5 | 1373 | 68 + 16 |
| 0 | Trailer | 1457 | 64 |
| 1 | `STAT` #6 | 1521 | 210 + 16 |
| 1 | `XREF` #7 | 1747 | 20 + 16 |
| 1 | Trailer | 1783 | 64 |

Sizes are payload plus the 16 bytes of object framing. Container overhead for the minted body is 228 bytes.

```
00000000: 894e 4f54 410d 0a1a 0a01 0100 3ac5 5944  .NOTA.......:.YD
00000010: 434f 4e54 0000 0001 0000 0268 7b22 6368  CONT.......h{"ch
00000020: 6169 6e22 3a7b 2263 6861 696e 4964 223a  ain":{"chainId":
00000030: 312c 226e 616d 6522 3a22 6574 6865 7265  1,"name":"ethere
```

| Value | Example |
|---|---|
| Header | `894e4f54410d0a1a0a0101003ac55944` |
| `Nota` type hash | `0x101cebe40001c1f920d6879c790953bf9ee100de676d84700a6991c9fe9263e0` |
| `metadataHash` | `0xfec7845fe0e94f248568afe4d26e53b1c6cfbd643d12afdad01a8f6481a68604` |
| `notaId` | `0x74820ee3bb5ccaf696c2792f648c4e4c931ea37415a3956c381592e00e42da95` |
| `resourceId` | `0x5e7876f6a775c7aa6499eeea02810c9278554263c4596e5d980d3ea9ce6739f1` |
| `keccak256(address-registered.nota)` | `0x2a092e93eb35d7bbab27b3a6de291034d0b5eb965add0dea9bfcaf06d4ebd89b` |

## Security Considerations

### One Representation

Signature-spoofing and shadow attacks on signed PDFs work because a signed document can be extended or re-read so that a viewer shows something other than what was signed. The container closes those routes structurally: object numbers are never reused, content-bearing object types are confined to revision 0, every byte must belong to exactly one structure, and JSON payloads have a single canonical serialization. A reader that finds any deviation rejects the file rather than choosing an interpretation.

### No Active Content

The format has no scripts, no actions, no embedded files, no compression, no encryption, and no reference that a reader resolves automatically. URLs that appear in metadata are data: readers MUST NOT fetch them without a user action and MUST render them as plain text.

### Forged Receipts and Rogue Registries

An offline reader cannot distinguish a real receipt from a fabricated one, and a file can name any contract as its registry. The trust rules handle both: nothing is shown as registered before the on-chain check, and the check is made only against registries the reader already trusts.

### Stale Annexes

A `STAT` annex can be truthful when written and wrong a day later, after a revocation. Readers MUST label offline snapshots with their age and MUST treat a file as unconfirmed until they have queried the registry.

### Everything in the Content Layer Is Public

Minting publishes the content and metadata on-chain permanently. Issuers MUST NOT place personal data, secrets, or anything they may need to retract in a `.nota` file. Revocation marks a record; it does not erase it.

### Checksums Are Not Authentication

CRC-32 and the trailer `digest` detect corruption and truncation. They are computable by anyone and provide no authenticity. Authenticity comes from the issuer signature and the registry record.
