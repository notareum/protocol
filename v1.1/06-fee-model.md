# 06 -- Fee Model

## Abstract

This document specifies the Notareum fee model: fee types, collection, burn mechanics, treasury allocation, and validator reward distribution. v1.1 adds one fee type, for minting.

## Motivation

Protocol fees serve three purposes: (1) fund validator rewards as a sustainable incentive for honest participation, (2) create deflationary pressure on NOTA supply through burning, and (3) capitalize the protocol treasury for ecosystem development.

## Specification

### Fee Types

Four fee types are defined in `NotareumFeeManager`. The first three are unchanged from v1.0:

| Fee Type | Enum Value | Description | Amount |
|---|---|---|---|
| `VERIFICATION` | 0 | Paid to request social verification of a file | 100/500/2,000 NOTA by level |
| `ALIAS_REGISTRATION` | 1 | Paid to register a human-readable alias | Governance-configurable |
| `DISPUTE_BOND` | 2 | Posted by reporters; returned or burned based on verdict | 1K/5K/25K NOTA by level; 1K for a content report |
| `MINT` | 3 | Paid by the submitter of a `mint` transaction | `mintFee`, initially 0 NOTA |

### Fee Constants (Verification Engine)

| Level | Fee |
|---|---|
| BASIC | 100 NOTA (`100 * 10^18`) |
| ENHANCED | 500 NOTA (`500 * 10^18`) |
| INSTITUTIONAL | 2,000 NOTA (`2000 * 10^18`) |

On a rejected verification, 50% of the fee (`REJECTION_REFUND_BPS = 5000`) is refunded to the requester and 50% forwarded to the fee manager.

### Mint Fee

Creating a `.nota` file requires a transaction, so creation always costs gas. The protocol MAY additionally charge `mintFee` NOTA per mint.

| Parameter | Value |
|---|---|
| Initial `mintFee` | 0 NOTA |
| Maximum | 10 NOTA (`MAX_MINT_FEE`) |
| Payer | `msg.sender` of the mint, which may be a relayer ([10-conformance-gate]) |
| Collected by | `NotareumNotaRegistry`, in the mint transaction, in one transfer with any `aliasFee` |
| Destination | The registry's `feeCollector`, which SHOULD be `NotareumFeeManager`, accounted as `FeeType.MINT` |

The initial value is zero for the same reason the whitepaper sets the protocol service fee to zero during early adoption: creating a file is the action the protocol most needs to be free of friction, and a recipient-side wallet that wants to sponsor mints should not have to acquire NOTA to do so. Gas is the floor that prices registry spam. Governance MAY raise `mintFee` if spam appears, up to a hard cap that prevents creation from being priced out of reach.

When a mint registers a new alias, `aliasFee` is charged in the same transaction and to the same payer.

### Burn Rate

The burn rate is configurable by governance within bounds:

| Parameter | Value |
|---|---|
| Default burn rate | 10% (`burnRate = 1000` bps) |
| Minimum burn rate | 0% (governance can set to 0) |
| Maximum burn rate | 50% (`MAX_BURN_RATE = 5000` bps) |

The `setBurnRate(uint256 rate)` function is restricted to `ROLE_PROTOCOL_ADMIN`.

### Treasury Rate

| Parameter | Value |
|---|---|
| Default treasury rate | 20% (`treasuryRate = 2000` bps) |
| Maximum treasury rate | 50% (`MAX_TREASURY_RATE = 5000` bps) |

### Combined Rate Constraint

`burnRate + treasuryRate` MUST NOT exceed 10,000 bps (100%). The contract enforces this on both `setBurnRate` and `setTreasuryRate`. The remainder after burn and treasury allocation flows to validators.

### Distribution Formula

Given `total = pendingFees`:

```
burnAmount     = (total * burnRate) / 10000
treasuryAmount = (total * treasuryRate) / 10000
validatorAmount = total - burnAmount - treasuryAmount
```

With defaults (10% burn, 20% treasury):
- 10% burned permanently
- 20% to treasury
- 70% to validators

### Validator Distribution

Validator rewards are split equally among all validators passed to `distributeFees(address[] validators)`. In production, this SHOULD be the set of active validators at the time of distribution weighted by recent verification count.

Each validator accumulates a `_validatorRewards` balance, claimable via `claimReward()`.

### Goal-Oriented Burn Dynamics

The whitepaper specifies an adaptive burn framework. Supply evolution:

```
S_{t+1} = S_t + M_t - B_t * p_burn - L_t + U_t
```

Where:
- `M_t`: tokens minted (goal-oriented, KPI-based)
- `B_t`: burnable tokens (fees + slashing)
- `p_burn`: burn rate
- `L_t`: governance-locked tokens (veNOTA)
- `U_t`: governance-unlocked tokens (veNOTA withdrawals)

When `M_t = 0` (after all allocations are distributed) and `L_t >= U_t`, the protocol becomes net deflationary. The burn rate governance parameter is the primary lever for supply management.

### Burn Rate Schedule (Whitepaper Guidance)

The whitepaper specifies a maturity-based burn schedule:

| Year | Recommended Burn Rate |
|---|---|
| Year 1 | 10% |
| Year 2 | 25% |
| Year 3+ | 50% |

Governance SHOULD follow this schedule but MAY deviate based on network conditions.

## Security Considerations

### Fee Manipulation

Governance-controlled fee parameters (burn rate, treasury rate, alias fee, mint fee) could be manipulated to benefit specific parties. The `ROLE_PROTOCOL_ADMIN` role SHOULD be held by a timelock with sufficient delay (at least 48 hours) to allow community review before parameter changes take effect.

### Validator Reward Distribution

In v1.0, the `distributeFees` function accepts a caller-supplied list of validators. This introduces a trust assumption: the caller must honestly supply the correct set. Future versions SHOULD implement on-chain validator tracking to make distribution trustless.

### Mint Fee as a Barrier

A non-zero `mintFee` taxes the creation of every file and is felt most by the users the protocol is trying to reach. `MAX_MINT_FEE` is a contract constant, not a governance parameter, so that no parameter vote can raise the cost of creation beyond it. Only an upgrade of the registry can change it, which is a Category A decision with a delay of at least 7 days ([07-governance]).

### Reentrancy

Fee collection and distribution involve token transfers. All transfers MUST use `SafeERC20` to handle non-standard ERC-20 tokens. The contract SHOULD follow checks-effects-interactions pattern and use a reentrancy guard if distribution logic is extended.
