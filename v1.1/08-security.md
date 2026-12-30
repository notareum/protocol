# 08 -- Security

## Abstract

This document specifies the Notareum security model: smart contract architecture, access control, identified threat vectors, mitigations, and emergency procedures. v1.1 adds the threats that come with a binary file format and with admitting content on-chain (T7 through T11), and with upgradeable contracts (T12).

## Motivation

The Notareum Protocol handles NOTA tokens in staking, fee, and slashing contracts. Smart contract vulnerabilities could result in irreversible fund loss. From v1.1 the protocol also decides, on-chain, which content may exist as a `.nota` file, and ships a file format that wallets will parse from untrusted sources. Both are attack surface. This document provides the threat model and mitigation strategies all implementations MUST consider.

## Specification

### Smart Contract Architecture

The protocol's on-chain components are organized into four groups:

**Core**:
- `NotareumNotaRegistry`: minting, file records, succession, and alias management
- `NotareumConformanceGate`: on-chain validation of content at mint (replaceable; versioned by ruleset)
- `NotareumVerificationEngine`: social verification lifecycle and consensus
- `NotareumAccessManager`: role-based access control

**Token**:
- `NotareumNOTAToken`: ERC-20 with votes, permit, pausable
- `NotareumVeNOTA`: ERC-721 vote-escrow

**Economics**:
- `NotareumValidatorStaking`: validator staking and tier management
- `NotareumFeeManager`: fee collection and distribution

**Dispute**:
- `NotareumSlashingManager`: validator disputes and content reports

All contracts except `NotareumAccessManager` extend `AccessManaged` and delegate authorization to the central `NotareumAccessManager` instance.

#### Upgradeability

Seven of the nine contracts are upgradeable. Each is an implementation behind an ERC-1967 proxy that follows the UUPS pattern (ERC-1822): `NotareumNotaRegistry`, `NotareumVerificationEngine`, `NotareumNOTAToken`, `NotareumVeNOTA`, `NotareumValidatorStaking`, `NotareumFeeManager`, and `NotareumSlashingManager`. The address of a contract is the address of its proxy. It does not change in an upgrade, and neither does stored state.

Two contracts are not upgradeable:

- `NotareumConformanceGate` holds no state. It is replaced through `setConformanceGate`, so that every record names the ruleset that admitted it.
- `NotareumAccessManager` authorizes every upgrade. It is replaced by moving each contract to a new manager with `updateAuthority`.

Who may upgrade, and after what delay, is specified in [07-governance].

### Access Control Model

See [07-governance] for role definitions. Function-level permissions are configured via `configureAllPermissions()`:

| Contract | Function | Required Role |
|---|---|---|
| Every upgradeable contract | `upgradeToAndCall` | `ROLE_UPGRADER` (7-day execution delay) |
| NOTAToken | `mint` | `ROLE_OPERATOR` |
| NOTAToken | `burn` | `ROLE_OPERATOR` |
| NOTAToken | `pause`/`unpause` | `ROLE_PAUSER` |
| VeNOTA | `pause`/`unpause` | `ROLE_PAUSER` |
| ValidatorStaking | `slash` | `ROLE_SLASHING_ARBITRATOR` |
| ValidatorStaking | `accrueRewards` | `ROLE_OPERATOR` |
| ValidatorStaking | `recordVerification` | `ROLE_OPERATOR` |
| NotaRegistry | `setStatus`, `setVerified` | `ROLE_OPERATOR` |
| NotaRegistry | `setAliasFee`, `setMintFee`, `setMaxMetadataBytes` | `ROLE_PROTOCOL_ADMIN` |
| NotaRegistry | `setConformanceGate` | `ROLE_GATE_ADMIN` (7-day execution delay) |
| NotaRegistry | `denyResource`, `denyIssuer` (add only) | `ROLE_SLASHING_ARBITRATOR` |
| NotaRegistry | `setDenied`, `setIssuerDenied` (add and remove) | `ROLE_PROTOCOL_ADMIN` |
| VerificationEngine | `setFeeManager`, `setRequestTimeout` | `ROLE_PROTOCOL_ADMIN` |
| SlashingManager | `resolveDispute` | `ROLE_SLASHING_ARBITRATOR` |
| SlashingManager | `dismissDispute` | `ROLE_SLASHING_ARBITRATOR` |
| SlashingManager | `resolveReport`, `dismissReport` | `ROLE_SLASHING_ARBITRATOR` |
| FeeManager | `setBurnRate` | `ROLE_PROTOCOL_ADMIN` |
| FeeManager | `setTreasuryRate` | `ROLE_PROTOCOL_ADMIN` |
| FeeManager | `collectFee` | `ROLE_OPERATOR` |
| FeeManager | `distributeFees` | `ROLE_OPERATOR` |

### Threat Model

#### T1 -- Smart Contract Exploit

**Risk**: Reentrancy, integer overflow, logic errors.
**Probability**: Low (with audits).
**Impact**: Critical -- potential loss of all staked NOTA.

**Mitigations**:
- All token transfers use OpenZeppelin `SafeERC20`.
- All contracts use Solidity 0.8.27 (built-in overflow protection).
- Multiple independent audits REQUIRED before mainnet deployment (minimum 3 tier-1 firms).
- Bug bounty program up to $500K.
- Formal verification of critical contracts (staking, verification engine).

#### T2 -- Validator Collusion

**Risk**: Majority of validators collude to falsely verify malicious resources.
**Probability**: Low (economic deterrent).
**Impact**: High -- false verifications mislead users.

**Mitigations**:
- Minimum 3 validators required for BASIC quorum; 15 for INSTITUTIONAL.
- Slash rates (25-75%) make coordinated fraud expensive.
- Reporter reward (10% of slashed) incentivizes whistleblowing.
- Daily limits prevent high-volume collusion campaigns.

#### T3 -- Sybil Attack on Validators

**Risk**: Attacker creates many validator accounts with minimal stakes to control quorum.
**Probability**: Low for high-value resources.
**Impact**: Medium -- false BASIC verifications possible if attacker controls 3+ validators.

**Mitigations**:
- Minimum 10,000 NOTA per validator.
- For BASIC: attacker needs 3 * 10,000 = 30,000 NOTA at risk.
- Higher verification levels require proportionally more capital.
- Quorum SHOULD scale with resource value in practice.

#### T4 -- Governance Attack

**Risk**: Large NOTA holder accumulates veNOTA to pass malicious governance votes.
**Probability**: Low (capital requirements).
**Impact**: High -- could alter protocol parameters.

**Mitigations**:
- Timelock on all governance actions (minimum 48 hours RECOMMENDED).
- Foundation multisig veto during bootstrapping phase.
- Voter participation quorum requirements.
- 4-year maximum lock means attacking capital is committed for years.

#### T5 -- Oracle / Price Manipulation

**Risk**: NOTA price manipulation affects staking economics.
**Probability**: Medium.
**Impact**: Medium -- may temporarily distort incentives.

**Mitigations**:
- Protocol fees are denominated in NOTA (not USD), reducing oracle dependency.
- Fee amounts are governance-adjustable to compensate for price changes.

#### T6 -- Denial of Service on Verification

**Risk**: Attacker submits many verification requests to exhaust validator daily limits.
**Probability**: Medium (requires capital).
**Impact**: Medium -- slows legitimate verifications.

**Mitigations**:
- Verification fees (100-2,000 NOTA per request) make flooding expensive.
- Daily limits per validator tier bound the impact.
- A request that stalls short of quorum expires after `requestTimeout` and is charged for the attestations it drew ([03-verification]).
- Future versions MAY implement priority queues or fee-based ordering.

#### T7 -- Parser Differential

**Risk**: Two readers interpret the same `.nota` bytes differently, so that a wallet displays one address and a signer or validator sees another. This is the mechanism behind the published signature-spoofing and shadow attacks on signed PDFs.
**Probability**: Medium (many independent SDK implementations).
**Impact**: Critical -- a recipient sends funds to an address other than the one that was verified.

**Mitigations**:
- One canonical byte representation; every deviation is a rejection, with no lenient mode ([01-nota-format]).
- Object numbers are never reused and content objects are confined to revision 0, so an appended revision cannot shadow signed content.
- The content hash is computed over typed values (EIP-712), not over bytes, so no reader's JSON parser participates in deciding identity.
- A shared conformance test suite of valid and deliberately malformed files, which every SDK MUST pass before release.
- Differential fuzzing across SDK implementations before mainnet.

#### T8 -- Conforming but Malicious Content

**Risk**: A file passes the Conformance Gate and describes a phishing address, a drainer contract, or an impersonated entity.
**Probability**: High. The gate cannot evaluate truth, and minting is open to anyone.
**Impact**: High if readers present a registered file as trustworthy; low if they do not.

**Mitigations**:
- `REGISTERED` and `VERIFIED` are distinct states: registry verification is not social verification, and readers MUST present them differently ([01-nota-format]).
- `controlProof` distinguishes an address minted by its own key from a claim about someone else's resource ([10-conformance-gate]).
- Content reports revoke files and populate the denylist ([05-slashing]).
- Display string rules remove the cheapest attacks (an address or link inside a name) at mint.

#### T9 -- Forged Receipt or Rogue Registry

**Risk**: An attacker hand-builds a container with a fabricated receipt, or one that names a registry contract the attacker deployed and that reports every file as verified.
**Probability**: High (trivial to attempt).
**Impact**: High if a reader trusts the file's own claims.

**Mitigations**:
- Readers show nothing stronger than "Not confirmed" until they have queried the registry.
- Readers query only registry deployments on their own pinned list, never an address taken from the file.
- Annex snapshots are hints and are labelled with their age when shown offline.

#### T10 -- Gate and Denylist Capture

**Risk**: Whoever controls gate replacement or the denylist blocks a legitimate issuer or resource from minting, or installs a gate that admits unsafe content.
**Probability**: Low.
**Impact**: High -- censorship of file creation, or silent weakening of the content rules.

**Mitigations**:
- Gate replacement has a role of its own with a 7-day execution delay, and the new source MUST be published first ([07-governance]).
- A ruleset MUST NOT relax the Content Safety Rules or the signature requirement.
- Every denylist change is an event; removals require `ROLE_PROTOCOL_ADMIN`.
- Existing records are never invalidated by a ruleset change.
- An upgrade of the registry could bypass all of these, so upgrades carry at least the same delay (T12).

#### T11 -- Registry Spam

**Risk**: An attacker mints large numbers of files to bloat state, pollute indexers, or bury a legitimate issuer's file among look-alikes.
**Probability**: Medium.
**Impact**: Medium.

**Mitigations**:
- Every mint costs gas linear in content size; governance MAY set a non-zero `mintFee`.
- An issuer holds at most one live file per resource.
- Look-alike files are `REGISTERED` and `CLAIMED`; the canonical pointer and verification status are what readers and indexers rank by.

#### T12 -- Malicious or Faulty Upgrade

**Risk**: Whoever controls `ROLE_UPGRADER` installs an implementation that takes staked or locked NOTA, rewrites file records, or removes a limit. Or an honest upgrade corrupts stored state through an incompatible storage layout.
**Probability**: Low.
**Impact**: Critical -- an upgrade can change any rule of the contract it replaces, including its constants.

**Mitigations**:
- Upgrades have a role of their own with a 7-day execution delay, and the new source MUST be published and verified first ([07-governance]).
- An upgrade is a public on-chain operation for the whole delay and can be cancelled during it.
- The storage layout of a new implementation MUST be checked against the deployed one before the upgrade is scheduled.
- An implementation contract MUST NOT be initializable on its own, and a proxy MUST be initialized in the transaction that creates it.

**Known limitation**: The delay gives notice, and not always an exit. A stake takes 14 days to unbond and a veNOTA lock can run for four years, so a participant who objects to an upgrade cannot always withdraw before a 7-day delay ends. An `UPGRADE_DELAY` longer than the unbonding period closes this gap for stakers.

### Privacy

Minting publishes the full content layer and metadata in calldata and event logs. This is permanent and is not undone by revocation. Issuers MUST NOT include personal data or anything confidential. A private-mint mode, in which the issuer proves conformance without revealing content, is future work.

### Emergency Procedures

#### Pause

All protocol contracts expose a `pause()` function restricted to `ROLE_PAUSER`. When paused:
- `mint`, `requestVerification`, `submitAttestation`, `reportNota`, `stake`, `requestUnstake`, `createLock`, and all other state-changing operations MUST revert.
- Configuration functions, including `setConformanceGate` and the denylist, and `upgradeToAndCall` MUST remain callable while paused, since the incident procedure depends on them.
- While the registry is paused no `.nota` file can be created. Pausing is therefore a halt of the protocol's primary function and SHOULD be as brief as the incident allows.
- Read operations MUST remain available.

**Trigger conditions**: active exploit, smart contract bug report credibly threatening funds, governance attack in progress.

**Procedure**:
1. `ROLE_PAUSER` multisig calls `pause()` on affected contract(s).
2. Notareum Labs posts public disclosure within 1 hour.
3. Incident response team assembles within 4 hours.
4. Fix deployed and audited.
5. `ROLE_PAUSER` calls `unpause()` after fix is validated.

#### Emergency Upgrade

A defect in an upgradeable contract is fixed by deploying a corrected implementation and upgrading the proxy to it. A defect in the Conformance Gate is fixed by deploying a corrected gate and calling `setConformanceGate`. Neither is exempt from its delay in an emergency. For an actively exploited defect, the affected contracts are paused for the duration of the delay.

A `notaId` is bound to the registry's address through the EIP-712 domain. An upgrade keeps the address, so every `notaId` stays valid. Migrating the registry to a new address changes the identity of every file. Any registry migration MUST carry forward a mapping from old to new `notaId` and MUST be treated as a MAJOR protocol version.

### Pre-Launch Security Requirements

Before mainnet deployment, implementations MUST complete:

1. Three independent smart contract audits from tier-1 security firms.
2. Formal verification of `NotareumVerificationEngine` and `NotareumValidatorStaking`, and of the `NotareumConformanceGate` text-safety and signature rules.
   - A published conformance test suite for the container format, passed by every official SDK.
   - Differential fuzzing of the official SDK parsers against each other and against the gate.
3. Bug bounty program active for minimum 30 days on testnet.
4. Insurance fund capitalized at 5% of TVL target.
5. Emergency multisig with minimum 3-of-5 signers, geographic distribution.

## Security Considerations

This entire document constitutes the security specification. Additional implementation-specific considerations should be documented by integrators based on their deployment context.
