# 05 -- Slashing and Dispute Resolution

## Abstract

This document specifies the dispute reporting and resolution mechanism: how misconduct is reported, bond amounts, resolution verdicts, slash rates, and token burn mechanics for slashed stakes.

## Motivation

Economic deterrence requires that misbehaving validators face credible financial penalties. The dispute system provides an adversarial check: any party with evidence of validator misconduct can report it by posting a bond. Successful disputes result in validator slashing and reporter rewards. Failed disputes result in bond burning, discouraging spam.

## Specification

### Dispute Lifecycle

```
OPEN --> RESOLVED_GUILTY (resolveDispute(id, true))
OPEN --> RESOLVED_INNOCENT (resolveDispute(id, false))
OPEN --> DISMISSED (dismissDispute(id))
```

Disputes can only transition from `OPEN`. Once resolved or dismissed, a dispute is final.

### Reporting a Dispute

Any account calls:

```
reportValidator(
  address validator,
  bytes32 resourceId,
  bytes calldata evidence
) -> uint256 disputeId
```

**Rules**:
- `validator` MUST be an active validator (`stakedAmount >= BASIC_MIN`).
- `evidence` MUST NOT be empty. The evidence is hashed on-chain (`keccak256(evidence)`); the raw bytes are not stored.
- The reporter posts a NOTA bond based on the validator's tier. Bond amounts:

| Dispute Level | Bond |
|---|---|
| BASIC | 1,000 NOTA |
| ENHANCED | 5,000 NOTA |
| INSTITUTIONAL | 25,000 NOTA |

Dispute level is determined from the validator's current tier:
- INSTITUTIONAL or ENTERPRISE tier validator -> `INSTITUTIONAL` dispute level
- PROFESSIONAL tier validator -> `ENHANCED` dispute level
- BASIC tier validator -> `BASIC` dispute level

### Dispute Resolution

The `resolveDispute(uint256 disputeId, bool guilty)` function is restricted to `ROLE_SLASHING_ARBITRATOR`. An arbitration committee reviews the evidence and renders a verdict.

#### Guilty Verdict

1. The validator's slash rate for their current tier is applied:

| Tier | Slash Rate |
|---|---|
| BASIC | 25% (2500 bps) |
| PROFESSIONAL | 35% (3500 bps) |
| ENTERPRISE | 50% (5000 bps) |
| INSTITUTIONAL | 75% (7500 bps) |

2. `slashedAmount = (stakedAmount * slashBps) / 10000`
3. Slashed tokens are transferred from `NotareumValidatorStaking` to `NotareumSlashingManager`.
4. Slashed tokens are forwarded to `burnAddress` (permanently removed from supply).
5. Reporter reward: `reporterReward = (slashedAmount * REPORTER_REWARD_BPS) / 10000` where `REPORTER_REWARD_BPS = 1000` (10%).
6. Reporter receives: `bondAmount + reporterReward`.

#### Innocent Verdict

1. The reporter's bond is transferred to `burnAddress` as anti-spam.
2. The validator's stake is unaffected.

#### Dismissal

Authorized dismissal returns the reporter's bond without penalty and without slashing the validator.

### Slash Burns

Slashed tokens MUST be burned. In v1.0, burning is implemented by transferring tokens to a `burnAddress` (dead address or token contract with burn capability). The effect is equivalent to permanent supply reduction.

**Burn scenarios** (from the whitepaper):
- False verification: 25-75% of stake (depends on tier).
- Repeated offenses: governance MAY increase effective slash rate up to 100%.
- Collusion: all involved validators' stakes subject to full slash via separate governance action.

### Dispute Struct

```solidity
struct Dispute {
  address reporter;
  address validator;
  bytes32 resourceId;
  bytes32 evidenceHash;
  uint256 bondAmount;
  DisputeLevel level;
  DisputeStatus status;
  uint256 createdAt;
  uint256 resolvedAt;
}
```

### Incentive Alignment

Let `P_detect` be the probability of detection for a malicious validator with stake `S` and tier slash rate `gamma`:

- Expected gain from a single false verification: verification fee share
- Expected loss: `P_detect * gamma * S`

For the system to be incentive compatible, `P_detect * gamma * S >> fee_share`. With INSTITUTIONAL tier (gamma = 75%), a 1M NOTA stake, and even 10% detection probability: expected loss = 0.10 * 0.75 * 1,000,000 = 75,000 NOTA, vastly exceeding any single verification fee (max 2,000 NOTA).

## Security Considerations

### Bond as Anti-Spam

Reporter bonds must be destroyed (not returned) on innocent verdicts. Returning bonds on innocent verdicts would allow frivolous dispute spam at zero cost, overwhelming the arbitration committee.

### Arbitration Committee Trust

In v1.0, dispute resolution is centralized to `ROLE_SLASHING_ARBITRATOR`. This is a bootstrapping compromise: full on-chain arbitration via governance voting is a future milestone. The arbitration role SHOULD be held by a multisig with a minimum 3-of-5 threshold to prevent unilateral abuse.

### Evidence Integrity

Evidence bytes are hashed on-chain but stored off-chain. The on-chain `evidenceHash` provides tamper-evidence for submitted evidence but does not ensure evidence availability. Implementations SHOULD use a decentralized storage system (IPFS) for evidence and submit the CID as evidence, enabling any party to retrieve and verify it.
