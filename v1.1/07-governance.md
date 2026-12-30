# 07 -- Governance

> **v1.1 status:** the NOTA token, veNOTA, allocation, and roles are carried over from v1.0 unchanged. v1.1 adds the governable parameters and restricted functions introduced by minting, the Conformance Gate, and content reports.

## Abstract

This document specifies the Notareum governance system: the NOTA token, the veNOTA vote-escrow mechanism, voting power calculation, lock constraints, and the categories of governable parameters.

## Motivation

Sustainable decentralized protocols require a mechanism for the community to adapt parameters as the network matures. The governance design aligns voting power with long-term commitment through vote-escrow: locking NOTA for longer periods grants proportionally greater voting power, creating strong incentives for governance participation by long-term stakeholders.

## Specification

### NOTA Token

The `NotareumNOTAToken` is an ERC-20 token with the following properties:

| Property | Value |
|---|---|
| Name | Notareum |
| Symbol | NOTA |
| Decimals | 18 |
| Initial supply | 1,000,000,000 NOTA (`1e27` wei) |
| Extensions | ERC20Votes, ERC20Permit, ERC20Burnable, ERC20Pausable |

The initial supply of 1,000,000,000 NOTA is minted to the deployer at construction. Additional minting is possible via `mint(address, uint256)` restricted to `ROLE_OPERATOR` for goal-oriented distribution (see [06-fee-model]).

### Token Allocation

| Category | Allocation | Cliff | Vesting | TGE |
|---|---|---|---|---|
| Team & Contributors | 18% | 12 months | 48 months | 0% |
| Foundation | 20% | 12 months | 48 months | 0% |
| Advisors | 5% | 6 months | 36 months | 0% |
| Private Sale | 25% | 3 months | 24 months | 10% |
| Public Sale | 8% | None | 6 months | 50% |
| Validator Incentives | 15% | 12 months | 48 months | 0% |
| Ecosystem Grants | 12% | None | 48 months | -- |
| Community & Adoption | 12% | None | 36 months | 5% |
| Treasury Reserve | 5% | -- | Governance | 0% |

### veNOTA Vote-Escrow

`NotareumVeNOTA` is an ERC-721 contract. Each locked position is represented as an NFT.

#### Lock Parameters

| Parameter | Value |
|---|---|
| Minimum lock duration | 91 days (`MIN_DURATION = 91 days`) |
| Maximum lock duration | 1,461 days (4 years) (`MAX_DURATION = 1461 days`) |
| Maximum voting multiplier | 10x (`MAX_MULTIPLIER = 10`) |

#### Creating a Lock

```
createLock(uint256 amount, uint256 duration) -> uint256 tokenId
```

- `amount`: NOTA to lock (MUST be > 0)
- `duration`: lock duration in seconds (MUST satisfy `MIN_DURATION <= duration <= MAX_DURATION`)
- Returns a new ERC-721 token ID representing the lock position

#### Voting Power Formula

Voting power decays linearly as the lock approaches expiry:

```
votingPower(tokenId) = amount * timeRemaining * MAX_MULTIPLIER / MAX_DURATION
```

Where:
- `timeRemaining = lockEnd - block.timestamp` (0 if expired)
- At maximum lock (1,461 days): `votingPower = amount * 10`
- At minimum lock (91 days): `votingPower = amount * 91 / 1461 ≈ amount * 0.062`
- At expiry: `votingPower = 0`

This matches the whitepaper specification: 3-month lock gives 1x voting power, 4-year lock gives 10x.

#### Managing Lock Positions

- `increaseLockAmount(uint256 tokenId, uint256 amount)`: Add more NOTA to an existing lock.
- `extendLock(uint256 tokenId, uint256 newDuration)`: Extend lock end time. New end MUST be later than current end.
- `withdraw(uint256 tokenId)`: Withdraw NOTA after lock expiry. Burns the NFT.

Only the NFT owner MAY modify or withdraw a lock position.

### Governance Parameters

Parameters are organized into categories by sensitivity:

#### Category A -- Critical (require veNOTA supermajority + timelock)

- Quorum sizes (`QUORUM_BASIC`, `QUORUM_ENHANCED`, `QUORUM_INSTITUTIONAL`)
- Approval thresholds (`THRESHOLD_BASIC`, `THRESHOLD_ENHANCED`, `THRESHOLD_INSTITUTIONAL`)
- Minimum stake requirements per tier
- Unbonding period duration
- Maximum burn rate (`MAX_BURN_RATE`)
- Replacement of the Conformance Gate (`setConformanceGate`), which changes the ruleset every future mint must pass ([10-conformance-gate])
- Upgrades of the protocol contracts (`upgradeToAndCall`), which can change any rule of a contract, including the constants named in this document

#### Category B -- Economic (require veNOTA majority)

- Active burn rate (`burnRate`)
- Treasury rate (`treasuryRate`)
- Alias registration fee (`aliasFee`)
- Verification fees per level
- Mint fee (`mintFee`, capped by the constant `MAX_MINT_FEE`)
- Maximum metadata size accepted by the gate (`maxMetadataBytes`)
- Social verification request timeout (`requestTimeout`, between 1 and 30 days)

#### Category C -- Operational (require `ROLE_PROTOCOL_ADMIN`)

- Treasury address
- Burn address
- Fee collector address
- Contract pause/unpause
- Removal of denylist entries

Denylist additions are made by `ROLE_SLASHING_ARBITRATOR` as the outcome of an upheld content report ([05-slashing]) or by `ROLE_PROTOCOL_ADMIN`. Every addition and removal emits an event.

#### Delay on Replacing the Conformance Gate

Replacing the gate changes what content can exist, so `setConformanceGate` MUST take effect only after a delay of at least 7 days (`GATE_REPLACEMENT_DELAY`).

With OpenZeppelin `AccessManager`, a delay belongs to a role grant, not to a function. Putting the delay on `ROLE_PROTOCOL_ADMIN` would hold every fee and parameter change for a week. The function therefore has a role of its own:

- `setConformanceGate` is the only function assigned to `ROLE_GATE_ADMIN`.
- Every grant of `ROLE_GATE_ADMIN` MUST carry an execution delay of at least `GATE_REPLACEMENT_DELAY`. A replacement is scheduled, is public for the whole delay, and is executed afterwards.
- The role's grant delay MUST also be at least `GATE_REPLACEMENT_DELAY`, so that a newly added member cannot act sooner than an existing one.
- The new gate's source MUST be published and verified before the replacement is scheduled.
- A new ruleset applies only to mints after it takes effect and MUST NOT relax the Content Safety Rules or the signature requirement.

`ROLE_ADMIN` can reassign any function to another role, so this guarantee is only as strong as the delay on `ROLE_ADMIN`. Before mainnet, `ROLE_ADMIN` MUST be held behind an execution delay of at least `GATE_REPLACEMENT_DELAY`. Pausing is unaffected: `ROLE_PAUSER` acts immediately, and a paused registry mints nothing while a corrected gate waits out its delay.

#### Delay on Upgrading Contracts

Seven of the nine contracts are upgradeable ([08-security]). An upgrade of the registry could install a different gate or drop the rules the registry enforces itself, so the guarantee above holds only if upgrades wait at least as long. `upgradeToAndCall` MUST take effect only after a delay of at least 7 days (`UPGRADE_DELAY`), and `UPGRADE_DELAY` MUST NOT be shorter than `GATE_REPLACEMENT_DELAY`.

- `upgradeToAndCall`, on every upgradeable contract, is the only function assigned to `ROLE_UPGRADER`.
- Every grant of `ROLE_UPGRADER` MUST carry an execution delay of at least `UPGRADE_DELAY`, and the role's grant delay MUST be at least as long.
- The new implementation's source MUST be published and verified before the upgrade is scheduled.
- An upgrade that adds an initializer MUST run it in the same transaction, through the call data of `upgradeToAndCall`.
- An upgrade of the registry MUST preserve every file record and MUST NOT change the EIP-712 domain, so that every existing `notaId` stays valid.

As with the gate, `ROLE_ADMIN` can grant `ROLE_UPGRADER` with no delay, so this guarantee is only as strong as the delay on `ROLE_ADMIN`.

### Access Control Roles

Access control is managed by `NotareumAccessManager` (extends OpenZeppelin `AccessManager`):

| Role ID | Name | Description |
|---|---|---|
| 0 | `ROLE_ADMIN` | Root admin; can manage all roles |
| 1 | `ROLE_PROTOCOL_ADMIN` | Manages protocol configuration parameters |
| 2 | `ROLE_FEE_MANAGER` | Manages fee collection and distribution |
| 3 | `ROLE_SLASHING_ARBITRATOR` | Resolves and dismisses disputes and content reports; adds denylist entries |
| 4 | `ROLE_TREASURY` | Treasury management |
| 5 | `ROLE_PAUSER` | Emergency pause across all contracts |
| 6 | `ROLE_OPERATOR` | Protocol operator (verification engine, slashing manager, staking record keeping) |
| 7 | `ROLE_GATE_ADMIN` | Replaces the Conformance Gate, and nothing else. Granted only with an execution delay of at least 7 days |
| 8 | `ROLE_UPGRADER` | Upgrades the protocol contracts, and nothing else. Granted only with an execution delay of at least 7 days |

### Progressive Decentralization

The governance roadmap follows three phases:

1. **Year 1 -- Foundation Leadership**: Foundation multisig holds `ROLE_ADMIN` and `ROLE_PROTOCOL_ADMIN`. veNOTA voting used for signaling and non-binding votes.
2. **Year 2 -- Hybrid Governance**: `ROLE_PROTOCOL_ADMIN` operations require passing veNOTA governance vote + Foundation multisig execution. On-chain voting for Category B parameters.
3. **Year 3+ -- Full Decentralization**: Community-elected councils hold administrative roles. Governor contract holds `ROLE_PROTOCOL_ADMIN`. Foundation retains only emergency multisig veto.

## Security Considerations

### Plutocracy Risk

Vote-escrow with 10x multiplier means large, long-term lockers have disproportionate voting power. The protocol SHOULD implement voter participation thresholds and quorum minimums to prevent governance capture by a small number of whale lockers.

### Governance Attack Window

The 14-day unbonding period from staking ([04-staking]) limits the speed at which an attacker can acquire and then exit validator stake after a governance attack. Lock periods from 91 days to 1,461 days further commit voting capital.

### Timelock

All governance-controlled Category A and B parameter changes SHOULD be subject to a timelock (minimum 48 hours) before execution, giving the community time to respond to malicious governance actions.
