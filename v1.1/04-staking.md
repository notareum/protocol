# 04 -- Staking

> **v1.1 status:** carried over from v1.0 with no normative changes. Statements about v1.0 behavior continue to apply. Where this document says a validator verifies a *resource*, read *file*. The verification validators perform is called social verification in v1.1 ([03-verification]).

## Abstract

This document specifies the Notareum validator staking system: tier assignment, stake minimums, unbonding mechanics, daily verification limits, reward multipliers, and slash rates.

## Motivation

Staking creates economic skin in the game for validators. Higher stakes unlock greater throughput and rewards but also increase slashing exposure. The tiered structure aligns validator behavior with protocol security: validators who invest more have both more to lose and more to gain from honest operation.

## Specification

### Validator Tiers

Four tiers are automatically assigned based on total staked NOTA. Constants are defined in `NotareumValidatorStaking`:

| Tier | Enum Value | Min Stake (NOTA) | Min Stake (wei) |
|---|---|---|---|
| `BASIC` | 1 | 10,000 | `10_000 * 10^18` |
| `PROFESSIONAL` | 2 | 50,000 | `50_000 * 10^18` |
| `ENTERPRISE` | 3 | 250,000 | `250_000 * 10^18` |
| `INSTITUTIONAL` | 4 | 1,000,000 | `1_000_000 * 10^18` |

A validator below `BASIC_MIN` (10,000 NOTA) has tier `NONE` (0) and is not recognized as an active validator.

### Tier Parameters

| Tier | Daily Verif. Limit | Slash Rate | Reward Multiplier |
|---|---|---|---|
| BASIC | 100 | 25% (2500 bps) | 1.0x (1000) |
| PROFESSIONAL | 500 | 35% (3500 bps) | 1.5x (1500) |
| ENTERPRISE | 2,500 | 50% (5000 bps) | 2.5x (2500) |
| INSTITUTIONAL | Unlimited | 75% (7500 bps) | 4.0x (4000) |

Reward multipliers are scaled by 1000 in the contract (e.g., 1.0x = 1000, 1.5x = 1500). The `INSTITUTIONAL_DAILY_LIMIT` is `type(uint256).max` representing no limit.

### Staking

To become a validator, an entity calls:

```
stake(uint256 amount)
```

**Rules**:
- `amount` MUST be greater than 0.
- `newTotal = existingStake + amount` MUST be at least `BASIC_MIN` (10,000 NOTA).
- NOTA tokens are transferred from the caller to the staking contract.
- Tier is automatically recalculated from `newTotal`.

Tier assignment MUST use the following logic:

```
if newTotal >= INSTITUTIONAL_MIN: INSTITUTIONAL
else if newTotal >= ENTERPRISE_MIN: ENTERPRISE
else if newTotal >= PROFESSIONAL_MIN: PROFESSIONAL
else if newTotal >= BASIC_MIN: BASIC
else: NONE
```

Additional stakes from existing validators add to `stakedAmount` and may upgrade the tier.

### Unbonding

Unstaking MUST go through a 14-day unbonding period:

```
UNBONDING_PERIOD = 14 days (1_209_600 seconds)
```

#### Step 1: Request Unstake

```
requestUnstake(uint256 amount)
```

- `amount` MUST be <= `stakedAmount`.
- `stakedAmount` is immediately reduced by `amount` and tier is recalculated.
- An `UnbondingRequest` is created with `releaseTime = block.timestamp + UNBONDING_PERIOD`.

#### Step 2: Complete Unstake

```
completeUnstake()
```

- All `UnbondingRequest` entries with `claimed = false` and `block.timestamp >= releaseTime` are processed.
- Total matured amounts are transferred to the caller.
- If no matured requests exist, MUST revert with `NothingToClaim`.

Multiple unbonding requests accumulate. Each is processed independently based on its own `releaseTime`.

### Daily Verification Limits

Each tier has a maximum number of verifications per calendar day (UTC):

```
today = block.timestamp / 86400
```

On each call to `recordVerification(validator)`:
- If `lastResetDay < today`, `dailyVerifications` is reset to 0 and `lastResetDay` updated.
- If `dailyVerifications >= dailyLimit(tier)`, the call MUST revert with `DailyLimitExceeded`.
- Otherwise, `dailyVerifications++` and `verificationCount++`.

### Rewards

Rewards are accrued on the validator's record via `accrueRewards(validator, amount)` (restricted to `ROLE_OPERATOR`). Validators claim via:

```
claimRewards()
```

This transfers `rewardsAccrued` NOTA to the caller and resets the balance to 0.

In v1.0, fee distribution from the Verification Engine distributes the verification fee equally among approving validators. Future versions MAY introduce stake-weighted reward distribution using the tier multipliers.

### Slashing

The `slash(address validator, uint256 amount)` function is restricted to `ROLE_SLASHING_ARBITRATOR`. It:
- Reduces `stakedAmount` by `amount` (capped at current stake).
- Recalculates tier.
- Transfers slashed tokens to the caller (the `SlashingManager`).

The SlashingManager applies slash based on the tier's slash rate (see [05-slashing]).

### ValidatorInfo Struct

```solidity
struct ValidatorInfo {
  uint256 stakedAmount;
  Tier tier;
  uint256 accuracyNumerator;
  uint256 accuracyDenominator;
  uint256 verificationCount;
  uint256 rewardsAccrued;
  uint256 dailyVerifications;
  uint256 lastResetDay;
}
```

### UnbondingRequest Struct

```solidity
struct UnbondingRequest {
  uint256 amount;
  uint256 releaseTime;
  bool claimed;
}
```

## Security Considerations

### Long Unbonding Period

The 14-day unbonding period prevents validators from staking, behaving maliciously, and quickly withdrawing before a dispute is resolved. The SlashingManager MUST be able to slash from `stakedAmount` (not unbonding amounts) within the unbonding window.

**Note**: In v1.0, slashing reduces `stakedAmount`. Tokens already in an unbonding queue are not slashable. This is a known limitation; future versions MAY extend slashing to cover unbonding amounts.

### Tier Downgrade Attack

When a validator's stake drops below a tier threshold (due to slashing or unstaking), their tier immediately downgrades. This can reduce daily limits and reward multipliers, discouraging gradual withdrawal strategies.

### Minimum Stake Security

For 15-validator INSTITUTIONAL quorum, the minimum combined stake is `15 * 10,000 NOTA = 150,000 NOTA`. An attacker controlling all 15 slots for a single malicious verification would stake at minimum this amount and risk losing 25% (BASIC tier) = 37,500 NOTA per discovered violation.
