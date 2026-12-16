# 10 -- Minting and the Conformance Gate

## Abstract

This document specifies how a `.nota` file comes into existence. In v1.1 a file is created by a `mint` transaction on `NotareumNotaRegistry`. The transaction carries the entire content layer through the **Conformance Gate**, an on-chain validator that accepts the content only if it conforms to the protocol's format rules, is authentically signed, and passes a set of deterministic content safety rules. A successful mint creates the registry record and emits the content, so every `.nota` file is on the registry from the moment it exists.

## Motivation

In v1.0, creating a file and registering it were separate steps, and most files were never registered. Three things followed:

- A recipient holding a file had no baseline. An unregistered file and a registered-but-unverified file looked the same, and both were only as trustworthy as the channel they arrived through.
- Conformance was enforced by whichever SDK the creator happened to use. A hand-written file could carry anything a lenient parser would tolerate: control characters, text-direction overrides, a display name that was itself an address.
- `register()` accepted any identifier from any caller. Nothing tied the registrant to the content, and the first caller to register a resource owned its record.

Routing creation through a contract makes the registry the single place where a file is admitted. The rules are public, identical for every creator, and enforced before the file exists rather than after it has been shared.

A contract can decide whether bytes obey a rule. It cannot decide whether a statement is true or whether an address belongs to a criminal. This document is explicit about which is which: see [What the Gate Does Not Decide](#what-the-gate-does-not-decide).

## Specification

### Mint Flow

1. **Compose.** The SDK assembles the content layer ([01-nota-format]) and, optionally, the metadata object. Strings are normalized to Unicode NFC. `metadataHash` is set to `keccak256` of the canonical metadata bytes, or to the zero hash.
2. **Preflight.** The SDK calls `check()` on the gate with `eth_call`. Non-conforming content is reported to the issuer immediately and at no cost, before anything is signed. The signature rule is evaluated last, so an unsigned preflight that fails only with `ConformanceFailed(9)` has passed every other rule and is ready to sign.
3. **Sign.** The issuer signs the EIP-712 `Nota` typed data. The digest is the `notaId`.
4. **Submit.** The issuer, or a relayer acting for them, sends `mint(nota, metadata, signature)`.
5. **Gate.** The registry invokes the gate. If any rule fails, the transaction reverts and no file exists.
6. **Record.** The registry stores the record with status `REGISTERED` and emits `NotaMinted` carrying the content, metadata, and signature.
7. **Finalize.** After the transaction is final on the registry chain, the SDK writes revision 0 of the container: `CONT`, `META`, `SIGN`, and an `RCPT` built from the event.

An SDK MUST NOT write a `.nota` file before step 7. Until then the content is a draft.

### Interface

```solidity
struct Chain    { string name; uint256 chainId; string network; }
struct Resource { string identifier; string name; string alias_; string description; }
struct Issuer   { address account; string name; string entityType; }

struct Nota {
  string   version;
  string   type_;
  Chain    chain;
  Resource resource;
  Issuer   issuer;
  bytes32  metadataHash;
  bytes32  supersedes;
  uint64   issuedAt;
  uint64   expiresAt;
}

enum ControlProof { CLAIMED, SELF }

// NotareumNotaRegistry
function mint(Nota calldata nota, bytes calldata metadata, bytes calldata signature)
  external returns (bytes32 notaId);

// NotareumConformanceGate
function check(Nota calldata nota, bytes calldata metadata, bytes calldata signature)
  external view returns (bytes32 notaId, bytes32 resourceId, ControlProof controlProof);

function RULESET() external view returns (uint16);

event NotaMinted(
  bytes32 indexed notaId,
  bytes32 indexed resourceId,
  address indexed issuer,
  uint16 ruleset,
  ControlProof controlProof,
  Nota nota,
  bytes metadata,
  bytes signature
);

error ConformanceFailed(uint8 rule);
```

`type_` and `alias_` carry a trailing underscore because `type` and `alias` are reserved words in Solidity. The EIP-712 type string uses the JSON member names `type` and `alias` ([01-nota-format]).

`mint` is callable by any account. The record's owner is `nota.issuer.account`, established by the signature, never `msg.sender`. This is what allows relayed, gasless minting.

### Gate Rules

All rules are evaluated on-chain in the mint transaction. A failure reverts with `ConformanceFailed(rule)`.

| Rule | Name | Requirement |
|---|---|---|
| G1 | Envelope | `version` is `"1.1"`. `type` is a registered resource type. `chain.name` matches `[a-z0-9-]{1,32}`. `chain.network` is `mainnet`, `testnet`, or `devnet`. `issuer.entityType` is empty, `individual`, or `organization`. |
| G2 | Field limits | Every string is within the byte limit given in [01-nota-format]. `chain.chainId` is at most 2^53 - 1. `metadata` is at most `maxMetadataBytes`. `signature` is at most `MAX_SIGNATURE_BYTES`. |
| G3 | Text safety | Every string, and the metadata bytes, satisfy the [Content Safety Rules](#content-safety-rules). |
| G4 | Identifier grammar | `resource.identifier` matches the grammar for its type and chain. See [Identifier Grammar](#identifier-grammar). |
| G5 | Alias grammar | `resource.alias` is empty or matches `[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.nota`. |
| G6 | Display strings | `resource.name`, `resource.description`, and `issuer.name` satisfy the [Display String Rules](#display-string-rules). |
| G7 | Metadata binding | Either `metadata` is empty and `metadataHash` is zero, or `metadata` is non-empty, `keccak256(metadata)` equals `metadataHash`, and `metadata` passes the [structural scan](#metadata-structural-scan). Empty metadata with a non-zero hash is refused, so that "no metadata" has one encoding. |
| G8 | Time window | `block.timestamp - MINT_WINDOW <= issuedAt <= block.timestamp + MAX_CLOCK_SKEW`. `expiresAt` is zero, or later than `block.timestamp` and at most 2^53 - 1. |
| G9 | Signature | `signature` is a valid signature of `notaId` by `issuer.account`: a 65-byte ECDSA signature with low `s` for an externally owned account, ERC-1271 for a contract account. |
| G10 | Uniqueness | No record exists for `notaId`. |
| G11 | Succession | The issuer's live file for this resource, if any, is named by `supersedes`. See [02-resource-registry]. |
| G12 | Denylist | Neither `resourceId` nor `issuer.account` is on the registry denylist. |
| G13 | Alias availability | `resource.alias` is empty, unbound, or already bound to this `(resourceId, issuer)` pair. |

Rules are evaluated in the order G1 through G8, then G10 through G13, then G9.

Fees are not a gate rule. `check()` is a view and cannot know who will submit the mint. The registry collects `mintFee`, and `aliasFee` for a newly bound alias, from `msg.sender` in the mint transaction ([06-fee-model]); a submitter who cannot pay makes the token transfer revert.

The registry MUST compute `notaId` and `resourceId` itself and refuse a gate that returns different values, and MUST enforce G10 through G13 itself whatever gate is installed. A faulty replacement gate can then admit bad content but cannot corrupt registry state.

| Parameter | Initial value | Adjustable by |
|---|---|---|
| `MINT_WINDOW` | 24 hours | Fixed per ruleset |
| `MAX_CLOCK_SKEW` | 15 minutes | Fixed per ruleset |
| `maxMetadataBytes` | 32,768 | Governance, never above the format limit |
| `MAX_SIGNATURE_BYTES` | 4,096 | Fixed per ruleset |
| `mintFee` | 0 NOTA | Governance, at most `MAX_MINT_FEE` (10 NOTA). See [06-fee-model]. |

### Content Safety Rules

These rules apply to every string in the content layer and to the metadata bytes. Readers MUST enforce the same rules when parsing a file, so that a file with a fabricated receipt cannot deliver content the gate would have refused. They are not the only gate rules that readers enforce: see [Rules Enforced by Readers](#rules-enforced-by-readers).

| Rule | Requirement | Code points refused |
|---|---|---|
| T1 | Well-formed UTF-8 | Overlong encodings, surrogates (U+D800 to U+DFFF), anything above U+10FFFF |
| T2 | No control characters | U+0000 to U+001F, U+007F to U+009F |
| T3 | No bidirectional controls | U+061C, U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069 |
| T4 | No invisible or formatting characters | U+00AD, U+034F, U+180E, U+200B to U+200D, U+2028, U+2029, U+2060 to U+2064, U+FEFF, U+FFF9 to U+FFFB, U+E0000 to U+E007F |
| T5 | No exotic spaces | U+00A0, U+1680, U+2000 to U+200A, U+202F, U+205F, U+3000. U+0020 is the only space. |
| T6 | No private-use or noncharacters | U+E000 to U+F8FF, U+FDD0 to U+FDEF, U+FFFE, U+FFFF, U+F0000 to U+10FFFF, and the last two code points of every plane |

T3 exists because a right-to-left override can make `0x1234...abcd` render with its characters reordered, so that the address a person reads is not the address in the file. T4 and T5 exist because invisible characters let two different strings look identical.

T4 refuses U+200C and U+200D, which have legitimate uses in Persian, several Indic scripts, and emoji sequences. v1.1 accepts that cost for display fields. Revisiting it with script-aware rules is future work.

### Identifier Grammar

| `type` | `chain.chainId` | `resource.identifier` MUST be |
|---|---|---|
| `address`, `contract` | greater than 0 | `0x` and 40 hex digits with a valid EIP-55 checksum |
| `transaction` | greater than 0 | `0x` and 64 lowercase hex digits |
| `nft` | greater than 0 | An EIP-55 address, `/`, and a decimal token ID with no leading zeros, at most 2^256 - 1 |
| `ipfs` | any | A bare CID: CIDv0 (`Qm` and 44 base58btc characters) or CIDv1 in lowercase base32 (`b` and characters from `a-z2-7`). The `ipfs://` prefix permitted in v1.0 MUST NOT be used. |
| `metadata` | any | A URI: a scheme matching `[a-z][a-z0-9+.-]*`, `:`, and one or more printable ASCII characters |
| `address`, `contract`, `transaction`, `nft` | 0 | 1 to 128 printable ASCII characters (U+0021 to U+007E) |
| governance-added types | any | Printable ASCII, unless the ruleset defines a grammar for the type |

Printable ASCII means U+0021 through U+007E throughout; the space is excluded. Each resource has exactly one valid identifier spelling, so it has exactly one `resourceId`.

For chains without an EIP-155 chain ID the gate checks only the character set. Whether a string is a valid Bitcoin or Solana address is a delegated check.

### Display String Rules

`resource.name`, `resource.description`, and `issuer.name`:

- MUST NOT begin or end with a space, and MUST NOT contain two consecutive spaces.
- MUST NOT contain `://`.
- MUST NOT contain `0x` or `0X` followed by eight or more hex digits.

A name is not a place for a link or a second address. A file whose identifier is one address and whose name displays another is the simplest substitution attack there is, and this rule removes it at the source. Links belong in metadata, where readers treat them as inert text.

### Metadata Structural Scan

The gate does not parse JSON. It makes one pass over the metadata bytes and requires that:

- the first byte is `{`, and the object it opens closes on the last byte;
- braces and brackets outside strings are balanced, each closed by its own kind, and never nest deeper than 8, counting the top-level object as 1;
- a backslash does not appear outside a string;
- every string is terminated;
- inside strings, a backslash is followed only by `"` or `\`.

The last point follows from canonical JSON: RFC 8785 escapes nothing except `"`, `\`, and control characters, and T2 already refuses control characters. So a `\u` escape can never be legitimate, and refusing it prevents a forbidden code point from being smuggled past T2 through T6 in escaped form.

The scan does not establish that the metadata is canonical JSON, or JSON at all: `{"b":1, "a":2}` passes it. Readers require canonical JSON ([01-nota-format]). A mint whose metadata passes the scan and is not canonical JSON therefore creates a registry record for which no valid file exists: reconstruction fails and every reader rejects the result. A conforming SDK always canonicalizes, so this befalls only an issuer who bypasses the SDK. Validators MUST reject such a file, and anyone MAY report it as `NON_CONFORMING` ([05-slashing]).

### Control Proof

The signature shows that `issuer.account` signed the content. Whether the issuer controls the *resource* is a separate question, and the gate records its answer:

| Value | Meaning | When |
|---|---|---|
| `SELF` | The gate established on-chain that the issuer controls the resource. | `type` is `address`, `chain.chainId` is greater than 0, the identifier equals `issuer.account`, and either the issuer signed as an externally owned account or `chain.chainId` is the registry chain. |
| `CLAIMED` | The issuer asserts an association with the resource. Nothing on-chain establishes it. | Every other case. |

An externally owned account's key is the same on every EVM chain, so its signature proves control of that address everywhere. A contract account exists only where it is deployed, so ERC-1271 proves control only on the registry chain. Any account with code is treated as a contract account. That includes an externally owned account that has delegated to code under EIP-7702: its signature is checked through ERC-1271, and it is recorded as `SELF` only on the registry chain.

`CLAIMED` is not a defect. It is the normal state of a contract, an NFT, a transaction, a multisig on another chain, or any non-EVM resource. Establishing control for those is the work of validators ([03-verification]), assisted by the native `controlProof` in metadata ([01-nota-format]). Readers MUST display the two values differently.

### Rules Enforced by Readers

Anyone can write a container by hand, so a reader cannot assume that the content of a file passed the gate. A reader MUST repeat every check that the file alone allows, and MUST reject the file if one fails. For ruleset 1:

| Rule | What the reader checks |
|---|---|
| G1 | As the gate. The reader MUST know the type ID of `type`, or it cannot compute `resourceId`, and it MUST reject a file whose type it does not know. |
| G2 | As the gate. For metadata the limit is the format limit of 32,768 bytes, whatever `maxMetadataBytes` is set to. |
| G3 | T1 through T6, on the bytes of every JSON payload. |
| G4, G5, G6 | As the gate. |
| G7 | `metadataHash` is the zero hash if there is no `META` object, and `keccak256` of its payload otherwise. The payload MUST also be canonical JSON, which the gate does not check. |
| G8 | As the gate, with `RCPT.mintedAt` in place of `block.timestamp`. |
| G9 | For `eip712-secp256k1`, as the gate. An `erc1271` signature cannot be checked offline. |
| G10 to G13 | Not checked. They depend on the state of the registry at the mint. |

`RCPT.controlProof` MUST be the value that [Control Proof](#control-proof) gives for the content, the signature scheme, and the registry chain.

A reader MUST NOT reject a file because a string is not in Unicode NFC. The gate cannot check normalization, so a minted file can contain such a string.

In a reader that knows its type, every file that the gate admitted under ruleset 1 passes these checks, except one whose metadata is not canonical JSON (see [Metadata Structural Scan](#metadata-structural-scan)).

### Reconstruction

`NotaMinted` carries everything in revision 0. Given a `notaId`, any party can:

1. Fetch the `NotaMinted` log with that `notaId` topic from a pinned registry deployment.
2. Serialize `nota` to canonical JSON as `CONT`, and take `metadata` verbatim as `META`.
3. Build `SIGN` from `signature` and `nota.issuer.account`, with `scheme` `erc1271` if the issuer has code and `eip712-secp256k1` otherwise.
4. Build `RCPT` from the log's position, block timestamp, `ruleset`, and `controlProof`.
5. Emit the container per [01-nota-format].

The result is byte-identical to the file the issuer's SDK wrote. The one exception is a record whose metadata is not canonical JSON, for which no valid file exists (see [Metadata Structural Scan](#metadata-structural-scan)). A `.nota` file can therefore be shared as a `nota:` reference, and a lost file can be recovered from the chain.

### Relayed Minting

Because the issuer is authenticated by signature, any account can submit the transaction and pay for it. Wallets and integrators MAY sponsor mints so that creating a file costs the issuer nothing and requires no NOTA.

A relayer cannot alter the content, change the issuer, or mint the same request twice (G10). It can decline or delay a request. An issuer whose relayer does so can submit the same signed request directly until `MINT_WINDOW` passes.

### Rulesets

The gate is a separate contract so that rules can evolve without redeploying the registry. Each gate reports a `RULESET` number, which the registry stores in the record and the file carries in its receipt.

- `setConformanceGate(address)` on the registry is restricted to `ROLE_GATE_ADMIN`, a role that exists for this one function and carries an execution delay of at least 7 days ([07-governance]).
- A new ruleset applies to mints after it takes effect. It never invalidates an existing record.
- A ruleset MAY tighten rules. A ruleset MUST NOT relax T1 through T6 or G9.
- A reader applies the rules of the ruleset named in `RCPT.ruleset`. Ruleset 1 is the only one defined. The specification of a later ruleset MUST state which of its rules readers enforce and how a reader that does not implement it treats its files. It MUST be published, and the SDKs updated, before a gate that reports it is installed. Otherwise existing readers would judge new files by the wrong rules.

### What the Gate Does Not Decide

Passing the gate means the content is well-formed, inert, authentically signed by the issuer, and not on the denylist. It does not mean the content is true. The following are outside what a contract can evaluate and are delegated:

| Check | Performed by |
|---|---|
| Full JSON grammar and the type-specific schema of metadata | SDK before signing; validators |
| Unicode NFC normalization; mixed-script and confusable names (UTS #39) | SDK before signing; validators |
| Validity of non-EVM identifiers (checksums, bech32, base58check) | SDK before signing; validators |
| The resource exists on its chain (contract deployed, transaction mined, token minted) | Validators |
| Control of a `CLAIMED` resource | Validators |
| The name is not an impersonation of another entity | Validators; content reports |
| The resource is not a phishing address, drainer contract, or scam token | Denylist (reactive); content reports; validators |

This is why `REGISTERED` and `VERIFIED` are different states. `REGISTERED` is what a contract can vouch for: registry verification. `VERIFIED` is what staked validators vouch for: social verification ([03-verification]). Content that turns out to be malicious after minting is handled by content reports ([05-slashing]): an upheld report revokes the record and MAY add the resource or the issuer to the denylist.

### Denylist

```solidity
function denyResource(bytes32 resourceId) external restricted;   // add only
function denyIssuer(address issuer) external restricted;         // add only
function setDenied(bytes32 resourceId, bool denied) external restricted;
function setIssuerDenied(address issuer, bool denied) external restricted;
```

`denyResource` and `denyIssuer` add an entry and are restricted to `ROLE_SLASHING_ARBITRATOR`, for use as the outcome of an upheld content report. `setDenied` and `setIssuerDenied` add or remove an entry and are restricted to `ROLE_PROTOCOL_ADMIN`. They are separate functions because the access manager assigns one role per function. Every change emits an event. The denylist blocks future mints; it does not alter existing records, which are revoked through the report process.

## Security Considerations

### The Limits of On-Chain Screening

The denylist is reactive: a resource is listed after someone has identified it as malicious. A new scam address passes the gate. The protocol's defense against that is not the gate but the distinction readers are required to draw between a registered file and a verified one, and the report process that removes bad records. Integrators MUST NOT describe a registered file as safe.

### Censorship

Whoever controls the denylist and the gate can stop a resource or an issuer from minting. This is a real power and it is governed accordingly: gate replacement carries a seven-day delay under its own role, every denylist change is a public event, and the arbitrator role is held by a multisig ([07-governance]). The protocol does not claim to be censorship-resistant at the mint boundary. It claims to be transparent about what was refused and by whom.

### Alias Front-Running

A pending mint reveals the alias it is about to register. An observer can submit a competing mint for the same alias with a higher fee. v1.1 does not prevent this. Issuers registering a contested alias SHOULD submit through a private transaction relay. A commit-reveal scheme is future work.

### Public Content

All content and metadata is published in calldata and logs. See the privacy note in [01-nota-format]. Use cases that need confidentiality, such as payment requests between two parties, SHOULD keep confidential terms out of the file or wait for a future private-mint mode.

### Mint Cost

Gate cost is linear in content size, since every byte is scanned. Deployments SHOULD place the registry on a chain where minting a typical 2 KB file is cheap enough to sponsor. The choice of chain is a deployment decision outside this specification.

### Finality

A receipt names a transaction and a block. If the file is written before the mint is final and the chain reorganizes, the receipt points at nothing. SDKs MUST wait for finality on the registry chain, or for an integrator-configured confirmation depth where finality is probabilistic.

### Signature Size

A contract account's signature is whatever its `isValidSignature` accepts, and the file carries it. Without a limit, a contract issuer could mint a file whose container exceeds the 65,536-byte file limit, which no reader would accept. `MAX_SIGNATURE_BYTES` is 4,096: room for more than sixty ECDSA signatures in a multisig, and small enough that revision 0 always fits ([01-nota-format]).

### Signature Malleability and Replay

The gate requires low-`s` ECDSA signatures. A mint request cannot be replayed on the same registry (G10) or on another registry or chain (the EIP-712 domain). A request that was never submitted expires after `MINT_WINDOW`.
