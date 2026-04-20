# 03 -- Verification Protocol

## Abstract

This document specifies the Notareum verification protocol: the lifecycle of a verification request, the three verification levels, quorum rules, attestation mechanics, consensus resolution, and the interaction between the Verification Engine and the Resource Registry.

## Motivation

Trust in a `.nota` resource requires more than a self-signed file. The verification protocol provides decentralized, economically-secured attestation: multiple independent staked validators must independently agree before a resource is marked VERIFIED on-chain. This creates a high-cost, multi-party barrier against fraudulent resource promotion.

## Specification

### Verification Levels

Three verification levels exist, scaling quorum size and fees with the sensitivity of the resource:

| Level | Quorum Required | Approval Threshold | Verification Fee |
|---|---|---|---|
| `BASIC` | 3 validators | 67% (6700 bps) | 100 NOTA |
| `ENHANCED` | 7 validators | 75% (7500 bps) | 500 NOTA |
| `INSTITUTIONAL` | 15 validators | 75% (7500 bps) | 2,000 NOTA |

These values are immutable constants in `NotareumVerificationEngine`:
- `QUORUM_BASIC = 3`
- `QUORUM_ENHANCED = 7`
- `QUORUM_INSTITUTIONAL = 15`
- `THRESHOLD_BASIC = 6700`
- `THRESHOLD_ENHANCED = 7500`
- `THRESHOLD_INSTITUTIONAL = 7500`
- `FEE_BASIC = 100 * 10^18`
- `FEE_ENHANCED = 500 * 10^18`
- `FEE_INSTITUTIONAL = 2000 * 10^18`

### Verification Request Lifecycle

#### 1. Prerequisite

A resource MUST be registered in the `NotareumNotaRegistry` ([02-resource-registry]) before a verification request can be submitted. The resource MUST NOT already have an active pending verification request.

#### 2. Request Submission

The requester calls:

```
requestVerification(bytes32 resourceId, VerificationLevel level) -> uint256 requestId
```

**Actions**:
- Transfers `feeForLevel(level)` NOTA from the requester to the Verification Engine.
- Creates a `VerificationRequest` record with `approvals = 0`, `rejections = 0`, `resolved = false`.
- Sets resource status to `PENDING` in the registry.
- Emits `VerificationRequested(requestId, resourceId, level, requester, fee)`.

Only one active request per resource is permitted. Attempting to create a second request while one is active MUST revert with `AlreadyPendingVerification`.

#### 3. Attestation Submission

Active validators call:

```
submitAttestation(bytes32 resourceId, bool approved)
```

**Rules**:
- Caller MUST be an active validator (staked >= `BASIC_MIN` NOTA in `NotareumValidatorStaking`).
- Each validator MAY vote exactly once per request. Duplicate votes MUST revert with `AlreadyVoted`.
- The validator's daily verification count is incremented via `staking.recordVerification(msg.sender)`.
- Approvals and rejections are tallied independently.

After each attestation, the engine MUST attempt to resolve the request.

#### 4. Resolution Logic

Resolution is attempted after every attestation. Resolution triggers when:

```
total = approvals + rejections >= quorumForLevel(level)
```

Once quorum is reached:

```
verified = (approvals * 10000) / total >= thresholdForLevel(level)
```

**If verified**:
- Resource status is set to `VERIFIED` in the registry.
- The full fee is distributed equally among approving validators.
- `_activeRequest[resourceId]` is cleared.

**If not verified** (rejected):
- Resource status is reverted to `UNVERIFIED`.
- 50% of the fee (`REJECTION_REFUND_BPS = 5000`) is refunded to the requester.
- The remaining 50% is forwarded to the `feeManager`.
- `_activeRequest[resourceId]` is cleared.

**Resolution emits**: `VerificationResolved(requestId, resourceId, verified, approvals, rejections)`.

### Consensus Model

Verification consensus is a binary classifier over validator attestations. Let `C(v_i, n_j) ∈ {0, 1}` where `C = 1` denotes approval by validator `v_i` for resource `n_j`. Consensus is reached when:

```
sum(w_i * C(v_i, n_j)) / sum(w_i) >= Q
```

Where `w_i` is the stake-weighted influence and `Q ∈ [0.67, 0.75]`.

In v1.0, stake-weighting is simplified to equal weight per validator (each vote counts as 1). Future versions MAY introduce stake-proportional weighting.

### Byzantine Fault Tolerance

For `n` validators with independent failure probability `p`:

```
P_fail = p^n
```

For `p = 0.05` (5% failure rate) and `n = 15`: `P_fail = 3.05e-20`, effectively negligible.

Verification time complexity:

```
T_verify(n) = O(k * log n)
```

Where `k` is the average number of attestations per resource.

### VerificationRequest Struct

```solidity
struct VerificationRequest {
  bytes32 resourceId;
  VerificationLevel level;
  address requester;
  uint256 feeDeposited;
  uint256 approvals;
  uint256 rejections;
  bool resolved;
}
```

### Querying State

```
getAttestations(bytes32 resourceId)
  -> (uint256 requestId, uint256 approvals, uint256 rejections, bool resolved)

getRequest(uint256 requestId) -> VerificationRequest
```

## Security Considerations

### Sybil Attacks

Validators must stake a minimum of 10,000 NOTA to participate. This creates a financial barrier against Sybil attacks. For INSTITUTIONAL level verification requiring 15 approvals, an attacker must control validators staking a combined minimum of 150,000 NOTA, plus absorb slashing losses if detected.

### Collusion

Colluding validators risk slashing when detected via the dispute mechanism ([05-slashing]). Slash rates for higher-tier validators (up to 75%) make collusion expensive relative to expected gains from false verification.

### Front-Running

Validator attestations are visible in the mempool. A malicious party could observe approvals accumulating and submit a rejection to prevent verification. The quorum threshold (67-75% approval) means this requires controlling multiple validators. Additionally, the requester controls timing of the original submission.

### Fee Griefing

An attacker could submit many low-level verification requests to consume validator daily limits. Daily limits (100-2,500 per tier) constrain validator capacity but also limit the impact of griefing. Fees (100-2,000 NOTA per request) make griefing campaigns expensive.
