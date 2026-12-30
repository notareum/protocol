# 03 -- Social Verification Protocol

## Abstract

This document specifies **social verification**: the process by which staked validators, acting through the Verification Engine, attest to a minted file. It covers the lifecycle of a request, the three verification levels, quorum rules, what validators are required to check, consensus resolution, and the interaction between the Verification Engine and the Resource Registry. Levels, quorums, thresholds, and fees are unchanged from v1.0. What changes in v1.1 is the subject of verification (a minted file, identified by `notaId`), the scope of the validator's task, and the name: v1.0 called this simply verification.

## Motivation

Every `.nota` file is now registered when it is created, and the Conformance Gate has already established that its content is well-formed, inert, and signed ([10-conformance-gate]). That leaves validators with the questions a contract cannot answer: is the content true, does the issuer control the resource, and is the resource something a person should be directed to? Social verification provides decentralized, economically secured attestation on those questions: multiple independent staked validators must agree before a file is marked `VERIFIED`.

v1.1 therefore has two kinds of verification, and this specification keeps their names apart:

- **Registry verification** is automatic. Every file passed the gate at mint, and any recipient can confirm a file against the registry with one read call ([01-nota-format]). It is mechanical: a contract evaluates rules.
- **Social verification** is optional. A file is submitted to the Verification Engine and independent staked validators reach consensus on it. It is social in that the judgment comes from a quorum of accountable participants, not from a rule.

A socially verified file has registry status `VERIFIED`. Contract identifiers (`requestVerification`, `submitAttestation`, `VerificationLevel`, `VERIFIED`) are unchanged from v1.0.

## Specification

### Verification Levels

| Level | Quorum Required | Approval Threshold | Verification Fee |
|---|---|---|---|
| `BASIC` | 3 validators | 67% (6700 bps) | 100 NOTA |
| `ENHANCED` | 7 validators | 75% (7500 bps) | 500 NOTA |
| `INSTITUTIONAL` | 15 validators | 75% (7500 bps) | 2,000 NOTA |

These values are constants in `NotareumVerificationEngine`. No function sets them, and changing one takes an upgrade of the contract ([07-governance]):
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

There is no registration step. A file that exists is already in the registry with status `REGISTERED`.

A request MAY be submitted for a file only when all of the following hold:

- its status is `REGISTERED`;
- it is live: not expired ([02-resource-registry]);
- it is the issuer's head for its resource, that is, it has not been superseded;
- the resource's canonical slot is free, or is held by a file from the same issuer ([02-resource-registry]).

The last condition means a resource has at most one verified issuer at a time. A second issuer who believes the canonical file is wrong uses the content report process ([05-slashing]) rather than a competing request.

#### 2. Request Submission

```
requestVerification(bytes32 notaId, VerificationLevel level) -> uint256 requestId
```

Any account MAY submit and pay for a request; it need not be the issuer.

**Actions**:
- Transfers `feeForLevel(level)` NOTA from the requester to the Verification Engine.
- Creates a `VerificationRequest` record with `approvals = 0`, `rejections = 0`, `resolved = false`, and `deadline = block.timestamp + requestTimeout`.
- Sets the file's status to `PENDING` in the registry.
- Emits `VerificationRequested(requestId, notaId, level, requester, fee, deadline)`.

Only one active request per file is permitted. A second request while one is active MUST revert with `AlreadyPendingVerification`. A request that fails a prerequisite MUST revert with `NotVerifiable(notaId)`.

#### 3. What Validators Check

A validator reconstructs the file from its `NotaMinted` event ([10-conformance-gate]) and MUST approve only if every item below holds. These are the checks the gate delegates.

| Check | Requirement |
|---|---|
| Conformance | The reconstructed container parses under the strict rules of [01-nota-format]. Metadata is valid JSON and matches the schema for the file's type. Strings are in Unicode NFC. |
| Identifier | The identifier is valid for its chain, including chain-native checksums and encodings that the gate cannot evaluate. |
| Existence | The resource exists on the named chain: the contract is deployed, the transaction is mined, the token is minted, the CID resolves. |
| Control | If `controlProof` is `CLAIMED`, the issuer's association with the resource is established by evidence: a valid native `controlProof` in metadata, an ERC-1271 check on the resource's own chain, a contract's deployer or owner, a transaction's sender, a token's current owner. |
| Identity | The name and issuer name do not impersonate another entity. Mixed-script and confusable names are treated as suspect. |
| Safety | The resource is not known to be a phishing address, a drainer contract, or a counterfeit of another asset. |

`ENHANCED` and `INSTITUTIONAL` requests carry the same checks at a higher quorum.

A validator who approves a file that fails any of these checks is subject to dispute under [05-slashing].

#### 4. Attestation Submission

```
submitAttestation(bytes32 notaId, bool approved)
```

**Rules**:
- Caller MUST be an active validator (staked >= `BASIC_MIN` NOTA in `NotareumValidatorStaking`).
- Each validator MAY vote exactly once per request. Duplicate votes MUST revert with `AlreadyVoted`.
- An attestation submitted after the request's `deadline` MUST revert with `RequestExpired`.
- The validator's daily verification count is incremented via `staking.recordVerification(msg.sender)`.
- Approvals and rejections are tallied independently.

After each attestation, the engine MUST attempt to resolve the request.

#### 5. Resolution Logic

Resolution triggers when:

```
total = approvals + rejections >= quorumForLevel(level)
```

Once quorum is reached:

```
verified = (approvals * 10000) / total >= thresholdForLevel(level)
```

**If verified**:
- The file's status is set to `VERIFIED` and its `level` is recorded, through `setVerified(notaId, level)` on the registry.
- The file becomes canonical for its resource. If the file has a `VERIFIED` predecessor, the predecessor becomes `SUPERSEDED` ([02-resource-registry]).
- The full fee is distributed equally among approving validators.
- `_activeRequest[notaId]` is cleared.

**If not verified** (rejected):
- The file's status returns to `REGISTERED`.
- 50% of the fee (`REJECTION_REFUND_BPS = 5000`) is refunded to the requester.
- The remaining 50% is forwarded to the `feeManager`.
- `_activeRequest[notaId]` is cleared.

**If the slot was taken meanwhile**: two issuers MAY have requests open for the same resource at once. If, when a request reaches an approving quorum, another issuer's file has already taken the canonical slot, the request is settled as not verified. The file returns to `REGISTERED`, the requester receives the rejection refund, the remainder is forwarded to the `feeManager`, and the approving validators receive nothing from that request.

**Resolution emits**: `VerificationResolved(requestId, notaId, verified, approvals, rejections)`.

A file's level is fixed by the request that verified it. To raise the level, the issuer mints a successor and requests verification of the successor at the higher level. The predecessor stays `VERIFIED` and canonical until the successor is verified ([02-resource-registry]), so the resource is never without a verified file during the change.

#### 6. Expiry

A request that validators never complete would leave its file `PENDING` indefinitely, and a `PENDING` file can be neither revoked nor superseded ([02-resource-registry]). Every request therefore has a deadline.

```
expireRequest(bytes32 notaId)
```

**Rules**:
- Callable by any account once `block.timestamp` is past the request's `deadline` and the request is unresolved. Before the deadline it MUST revert with `RequestNotExpired`.
- The request is marked resolved and `_activeRequest[notaId]` is cleared.
- The file's status returns to `REGISTERED`. Its issuer can then revoke it, supersede it, or request again.
- The fee is divided by how much of the quorum was delivered. With `votes = approvals + rejections` and `quorum = quorumForLevel(level)`:

```
refund    = feeDeposited * (quorum - votes) / quorum   -> requester
remainder = feeDeposited - refund                      -> feeManager
```

- Emits `VerificationExpired(requestId, notaId, approvals, rejections, refund)`.

A request that drew no attestations is refunded in full. Otherwise the requester pays for the validator capacity the request consumed. That is what stops a stalled request from being a free way to use up validators' daily limits.

A request's deadline is fixed when it is submitted. Changing `requestTimeout` does not move the deadline of an open request.

| Parameter | Initial value | Bounds | Adjustable by |
|---|---|---|---|
| `requestTimeout` | 7 days | 1 day to 30 days | Governance, through `setRequestTimeout` |

### Consensus Model

Verification consensus is a binary classifier over validator attestations. Let `C(v_i, n_j) ∈ {0, 1}` where `C = 1` denotes approval by validator `v_i` for file `n_j`. Consensus is reached when:

```
sum(w_i * C(v_i, n_j)) / sum(w_i) >= Q
```

Where `w_i` is the stake-weighted influence and `Q ∈ [0.67, 0.75]`.

As in v1.0, stake-weighting is simplified to equal weight per validator (each vote counts as 1). Future versions MAY introduce stake-proportional weighting.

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

Where `k` is the average number of attestations per file.

### VerificationRequest Struct

```solidity
struct VerificationRequest {
  bytes32 notaId;
  VerificationLevel level;
  address requester;
  uint256 feeDeposited;
  uint256 approvals;
  uint256 rejections;
  uint64 deadline;
  bool resolved;
}
```

### Querying State

```
getAttestations(bytes32 notaId)
  -> (uint256 requestId, uint256 approvals, uint256 rejections, bool resolved)

getRequest(uint256 requestId) -> VerificationRequest
```

### The Trust Ladder

After v1.1 a file is always in one of these positions. Each adds to the one before.

| Position | Established by | What it tells a recipient |
|---|---|---|
| Registered | Conformance Gate, on-chain | The file is well-formed, inert, signed by its issuer, and not denylisted. |
| Registered, control `SELF` | Conformance Gate, on-chain | Additionally, the issuer controls the address in the file. |
| Socially verified (`VERIFIED`) | Verification Engine: validator quorum | Additionally, staked validators have checked existence, control, identity, and safety. |

The first two positions are registry verification and hold for files without any further action. The third is social verification and is optional.

## Security Considerations

### Sybil Attacks

Validators must stake a minimum of 10,000 NOTA to participate. This creates a financial barrier against Sybil attacks. For INSTITUTIONAL level verification requiring 15 approvals, an attacker must control validators staking a combined minimum of 150,000 NOTA, plus absorb slashing losses if detected.

### Collusion

Colluding validators risk slashing when detected via the dispute mechanism ([05-slashing]). Slash rates for higher-tier validators (up to 75%) make collusion expensive relative to expected gains from false verification.

### Front-Running

Validator attestations are visible in the mempool. A malicious party could observe approvals accumulating and submit a rejection to prevent verification. The quorum threshold (67-75% approval) means this requires controlling multiple validators. Additionally, the requester controls timing of the original submission.

### Fee Griefing

An attacker could submit many low-level verification requests to consume validator daily limits. Daily limits (100-2,500 per tier) constrain validator capacity but also limit the impact of griefing. Fees (100-2,000 NOTA per request) make griefing campaigns expensive. Because any account may pay for a request on any registered file, an attacker can also force a file through verification its issuer did not ask for; the outcome is still decided by validators, and a rejection leaves the file `REGISTERED`.

### Stalled Requests

Expiry happens only when someone calls `expireRequest`. The call is permissionless, and the issuer and the requester both have reason to make it. Validators could withhold attestations so that a request expires, denying a file verification without casting a rejection. Doing so forfeits the fee they would have earned, costs the requester nothing for the missing attestations, and leaves the issuer free to request again.

### Occupying the Canonical Slot

An attacker who obtains verification for a resource they do not control blocks the rightful issuer from requesting verification until the false file is revoked. Obtaining that verification requires a quorum of validators to approve a `CLAIMED` file without evidence of control, each of whom is then exposed to slashing. The rightful issuer's remedy is a content report.

### Verification Is of Content at a Point in Time

Validators attest to a specific file as it stood when they voted. A contract can be upgraded and an address can be compromised afterwards. `expiresAt` lets an issuer bound how long a file is relied on, and content reports allow a verified file to be challenged at any time.
