# 08 -- Security

## Abstract

This document specifies the Notareum security model: smart contract architecture, access control, identified threat vectors, mitigations, and emergency procedures.

## Motivation

The Notareum Protocol handles NOTA tokens in staking, fee, and slashing contracts. Smart contract vulnerabilities could result in irreversible fund loss. This document provides the threat model and mitigation strategies all implementations MUST consider.

## Specification

### Smart Contract Architecture

The protocol's on-chain components are organized into four groups:

**Core**:
- `NotareumNotaRegistry`: resource registration and alias management
- `NotareumVerificationEngine`: verification lifecycle and consensus
- `NotareumAccessManager`: role-based access control

**Token**:
- `NotareumNOTAToken`: ERC-20 with votes, permit, pausable
- `NotareumVeNOTA`: ERC-721 vote-escrow

**Economics**:
- `NotareumValidatorStaking`: validator staking and tier management
- `NotareumFeeManager`: fee collection and distribution

**Dispute**:
- `NotareumSlashingManager`: dispute reporting and resolution

All contracts except `NotareumAccessManager` extend `AccessManaged` and delegate authorization to the central `NotareumAccessManager` instance.

### Access Control Model

See [07-governance] for role definitions. Function-level permissions are configured via `configureAllPermissions()`:

| Contract | Function | Required Role |
|---|---|---|
| NOTAToken | `mint` | `ROLE_OPERATOR` |
| NOTAToken | `burn` | `ROLE_OPERATOR` |
| NOTAToken | `pause`/`unpause` | `ROLE_PAUSER` |
| VeNOTA | `pause`/`unpause` | `ROLE_PAUSER` |
| ValidatorStaking | `slash` | `ROLE_SLASHING_ARBITRATOR` |
| ValidatorStaking | `accrueRewards` | `ROLE_OPERATOR` |
| ValidatorStaking | `recordVerification` | `ROLE_OPERATOR` |
| NotaRegistry | `setVerificationStatus` | `ROLE_OPERATOR` |
| NotaRegistry | `setAliasFee` | `ROLE_PROTOCOL_ADMIN` |
| VerificationEngine | `setFeeManager` | `ROLE_PROTOCOL_ADMIN` |
| SlashingManager | `resolveDispute` | `ROLE_SLASHING_ARBITRATOR` |
| SlashingManager | `dismissDispute` | `ROLE_SLASHING_ARBITRATOR` |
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
- Future versions MAY implement priority queues or fee-based ordering.

### Emergency Procedures

#### Pause

All protocol contracts expose a `pause()` function restricted to `ROLE_PAUSER`. When paused:
- `register`, `requestVerification`, `submitAttestation`, `stake`, `requestUnstake`, `createLock`, and all other state-changing operations MUST revert.
- Read operations MUST remain available.

**Trigger conditions**: active exploit, smart contract bug report credibly threatening funds, governance attack in progress.

**Procedure**:
1. `ROLE_PAUSER` multisig calls `pause()` on affected contract(s).
2. Notareum Labs posts public disclosure within 1 hour.
3. Incident response team assembles within 4 hours.
4. Fix deployed and audited.
5. `ROLE_PAUSER` calls `unpause()` after fix is validated.

#### Emergency Upgrade

Protocol contracts are NOT upgradeable in v1.0 (no proxy pattern). Emergency fixes require deploying new contracts and migrating state. The `NotareumAccessManager` can be repointed to new contract addresses by `ROLE_ADMIN`.

### Pre-Launch Security Requirements

Before mainnet deployment, implementations MUST complete:

1. Three independent smart contract audits from tier-1 security firms.
2. Formal verification of `NotareumVerificationEngine` and `NotareumValidatorStaking`.
3. Bug bounty program active for minimum 30 days on testnet.
4. Insurance fund capitalized at 5% of TVL target.
5. Emergency multisig with minimum 3-of-5 signers, geographic distribution.

## Security Considerations

This entire document constitutes the security specification. Additional implementation-specific considerations should be documented by integrators based on their deployment context.
