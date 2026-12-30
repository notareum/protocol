# Changelog

All notable changes to the Notareum Protocol specifications are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [Unreleased]

Applies to v1.1. The file format, the consensus rules, and the slash, reward, and fee rates are unchanged.

### Changed

- Seven of the nine contracts are upgradeable, through ERC-1967 proxies and the UUPS pattern. `08-security.md` said that no contract was. The Conformance Gate and the access manager are still not proxies.
- `03-verification.md` and `06-fee-model.md`: the quorums, thresholds, and verification fees, and `MAX_MINT_FEE`, are constants that no function sets. An upgrade can change them, and the text now says so.

### Fixed

- `05-slashing.md`: the reporter's reward on a guilty verdict is paid out of the slashed tokens, and the rest is burned. The text burned the whole slash and paid a reward as well, without saying where the reward came from. `NotareumSlashingManager` paid it from the bonds of other open disputes. The rates are the same: 10% of the slash to the reporter, so 90% of it is burned where the text said all of it.

### Added

- `07-governance.md`: `ROLE_UPGRADER` (role 8), `UPGRADE_DELAY` of at least 7 days and never shorter than `GATE_REPLACEMENT_DELAY`, and the rules an upgrade has to follow. Upgrades are a Category A decision.
- `08-security.md`: threat T12 (malicious or faulty upgrade). Upgrades stay available while a contract is paused, and are not exempt from their delay in an emergency.

`contracts/` defines the role and restricts `upgradeToAndCall` to it. The delay belongs to each grant of the role, so it is set by whoever deploys: the contracts do not enforce a minimum.

---

## [1.1.0] -- 2026-12-29

v1.1 is the active version of the protocol. It supersedes v1.0.

Two workflow changes: the `.nota` file becomes a structured container, and a file is created by minting it through the contracts.

### Compatibility

v1.1 is **not wire-compatible with v1.0**. v1.0 parsers cannot read v1.1 files, and a v1.0 JSON document is not a valid v1.1 file. Under this repository's versioning policy a change to the `.nota` format is a MAJOR change. It is numbered 1.1 because v1.0 has only been deployed to testnet and no mainnet files exist to break. The number was kept when v1.1 became the active version.

Migration: a v1.0 document is imported as a draft, its fields mapped onto the v1.1 content layer, signed by the issuer, and minted.

### Added

- `01-nota-format.md`: binary container format. Magic number `89 4E 4F 54 41 0D 0A 1A 0A`, numbered typed objects (`CONT`, `META`, `SIGN`, `RCPT`, `STAT`, `XREF`), per-revision cross-reference table and 64-byte trailer, append-only annex revisions. Media type `application/vnd.notareum.nota`.
- `01-nota-format.md`: `notaId`, the EIP-712 digest of the content layer under the registry's domain. Reader trust rules and required display states. `nota:` reference URIs.
- `10-conformance-gate.md` (new): mint flow, `mint()` and `check()` interfaces, gate rules G1 through G13, Content Safety Rules T1 through T6, identifier grammar per type, control proof (`SELF` or `CLAIMED`), reconstruction of a file from its `NotaMinted` event, relayed minting, rulesets, denylist.
- `02-resource-registry.md`: file records keyed by `notaId`; `headOf` and `canonicalOf` pointers; succession via `supersedes`; `SUPERSEDED` status; expiry; `resourceTypeIdByName`.
- `05-slashing.md`: content reports (`reportNota`, `resolveReport`, `dismissReport`) with a 1,000 NOTA bond.
- `06-fee-model.md`: fee type `MINT`.
- `08-security.md`: threats T7 (parser differential), T8 (conforming but malicious content), T9 (forged receipt or rogue registry), T10 (gate and denylist capture), T11 (registry spam); privacy section.
- `examples/`: two sample files and a generator that re-reads them from the trailer.
- `01-nota-format.md`: rules for labelling a file with its media type and for treating the label as a hint.
- `media-type/`: the IANA registration application for `application/vnd.notareum.nota` (submitted 2026-12-15, awaiting review), and definitions of the type for web servers, Linux, `file(1)`, Apple platforms, and Windows.
- `internet-draft/`: an Internet-Draft that specifies the format and requests the media type `application/nota` ([posted to the IETF](https://datatracker.ietf.org/doc/draft-notareum-nota-format/) on 2026-12-16 as revision 00).

### Changed

- A `.nota` file MUST contain a registry receipt. Unminted content is a draft and is not a `.nota` file.
- Verification has two stages. Registry verification is automatic for every file. Verification by the Verification Engine is the optional second stage and is named **social verification**. Its levels, quorums, fees, contract identifiers, and the `VERIFIED` status are unchanged.
- Signing moves from EIP-191 over a string built from the `resource` object to EIP-712 over the whole content layer.
- `UNVERIFIED` is renamed `REGISTERED` (value 0 unchanged).
- `requestVerification`, `submitAttestation`, and `reportValidator` take a `notaId` in place of a `resourceId`.
- A resource has at most one `VERIFIED` (canonical) file; `requestVerification` is refused while another issuer holds it.
- Aliases bind to a `(resourceId, issuer)` pair, MUST match `[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.nota`, and are registered at mint.
- `ipfs` identifiers are bare CIDs; the `ipfs://` prefix is no longer permitted.
- Content schema: `resource.metadata` moves to the `META` object; `issuer.address` is renamed `issuer.account`; every member is required.
- Design principle "Human Readable" becomes "Inspectable"; "Registered by Construction" and "Inert and Unambiguous" are added.

### Removed

- `register()`, `updateResource()`, `registerAlias()`, and `proofHash`.
- The `verification` and `signature` blocks and `issuer.verified` from the content. Status is read from the registry; snapshots are cached in annex objects.
- Media type `application/vnd.notareum.nota+json`, retained only to label legacy v1.0 documents.

### Corrected after first implementation

Defects found by the reference implementations in `core/` and `contracts/`, fixed before v1.1 became active:

- The native `controlProof` message contained line feeds, which the text-safety rules refuse. It is now a single line.
- `chain.chainId`, `issuedAt`, and `expiresAt` are capped at 2^53 - 1, enforced by the gate, so every minted value can be written in canonical JSON.
- Alias conflicts revert with `ConformanceFailed(13)`; `AliasAlreadyTaken` is gone. An alias resolves to its holder's head file in both `01` and `02`.
- G13 is alias availability only. Fees are collected by the registry, since `check()` is a view. Rule order is fixed with G9 last, so an unsigned preflight can pass every other rule.
- `setVerified(notaId, level)` added, because `setStatus` cannot carry the level.
- Denylist functions split by role: `denyResource` / `denyIssuer` (arbitrator, add only) and `setDenied` / `setIssuerDenied` (admin).
- Type ID 255 is unusable; empty metadata has one encoding; "open" and "live" are distinguished; one spelling fixed for hex values and addresses; several reader and scan rules pinned to their strictest reading.
- Readers enforce every gate rule that can be checked from the file alone, G1 through G9, and not only the Content Safety Rules. `10` and `01` now say so, as the `core/` reader already did. `10` also says that a reader does not refuse a string for not being in NFC, and that a later ruleset must define how readers treat its files.
- Canonical slot rules written down in `02`: concurrent requests from two issuers, a holder under report, an expired holder, a successor verified during a report, and revoking a successor. They follow the `contracts/` implementation.
- Stated plainly: the gate cannot check that metadata is canonical JSON, so a mint that bypasses the SDK can create a record with no valid file.

### Specified, not yet implemented

Three rules written after the first implementation. The spec states them; `contracts/` does not enforce them yet.

- **Request expiry** (`03`): every social verification request has a deadline of `requestTimeout`. After it, `submitAttestation` reverts and anyone may call `expireRequest`, which returns the file to `REGISTERED` and refunds the fee in proportion to the attestations that were not delivered. Needs: `deadline`, `expireRequest`, `setRequestTimeout` in `NotareumVerificationEngine`.
- **Signature size** (`10`, `01`): a signature is at most 4,096 bytes, under gate rule G2. Needs: the check in `NotareumConformanceGate`. The `core/` reader enforces it, and the TypeScript SDK refuses to mint with a longer signature, because a gate without the check would admit a file that no reader accepts.
- **Gate replacement role** (`07`): `setConformanceGate` moves from `ROLE_PROTOCOL_ADMIN` to a dedicated `ROLE_GATE_ADMIN` (role 7) granted with a 7-day execution delay. Needs: the role and its wiring in `NotareumAccessManager`, and grants in the deploy script.

### Protocol Parameters (v1.1)

| Parameter | Value |
|---|---|
| Maximum file size | 65,536 bytes |
| Maximum content layer | 4,096 bytes |
| Maximum metadata | 32,768 bytes |
| `mintFee` | 0 NOTA initially; cap 10 NOTA |
| `MINT_WINDOW` | 24 hours |
| `MAX_SIGNATURE_BYTES` | 4,096 |
| Gate replacement | `ROLE_GATE_ADMIN`, 7-day execution delay |
| `requestTimeout` | 7 days (1 to 30 days) |
| Content report bond | 1,000 NOTA |

All v1.0 parameters are unchanged.

---

## [1.0.0] -- 2026-02-01

### Added

- `00-overview.md`: Protocol overview, design principles, and system architecture.
- `01-nota-format.md`: Complete `.nota` file format specification (JSON-based schema, all fields, content types, MIME type, signature scheme).
- `02-resource-registry.md`: Resource registration, six resource types, identifier encoding, alias system, on-chain anchoring.
- `03-verification.md`: Verification protocol, three verification levels, quorum rules (3/7/15), approval thresholds (67%/75%), attestation lifecycle, consensus resolution.
- `04-staking.md`: Four validator tiers (Basic/Professional/Enterprise/Institutional), stake minimums (10K/50K/250K/1M NOTA), unbonding period (14 days), daily verification limits, reward multipliers.
- `05-slashing.md`: Dispute submission, bond amounts, slash rates per tier (25%/35%/50%/75%), resolution verdicts, reporter reward (10% of slashed), burn mechanics.
- `06-fee-model.md`: Three fee types (verification/alias/dispute bond), burn rate (default 10%, max 50%), treasury allocation (default 20%), validator reward distribution.
- `07-governance.md`: NOTA token supply (1B), veNOTA vote-escrow system, lock periods (91 days to 1461 days), voting power formula (up to 10x), governance parameter categories.
- `08-security.md`: Threat model, smart contract architecture, access control roles, attack vectors and mitigations, emergency procedures.
- `09-glossary.md`: Canonical definitions for all protocol terms.

### Protocol Parameters (v1.0)

| Parameter | Value |
|---|---|
| Initial NOTA supply | 1,000,000,000 |
| Quorum BASIC | 3 validators |
| Quorum ENHANCED | 7 validators |
| Quorum INSTITUTIONAL | 15 validators |
| Threshold BASIC | 67% (6700 bps) |
| Threshold ENHANCED/INSTITUTIONAL | 75% (7500 bps) |
| Min stake BASIC | 10,000 NOTA |
| Min stake PROFESSIONAL | 50,000 NOTA |
| Min stake ENTERPRISE | 250,000 NOTA |
| Min stake INSTITUTIONAL | 1,000,000 NOTA |
| Unbonding period | 14 days |
| Default burn rate | 10% (1000 bps) |
| Max burn rate | 50% (5000 bps) |
| Default treasury rate | 20% (2000 bps) |
| veNOTA min lock | 91 days (~3 months) |
| veNOTA max lock | 1,461 days (4 years) |
| veNOTA max multiplier | 10x |
