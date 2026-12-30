# Notareum Protocol v1.0

**Status: superseded by [v1.1](../v1.1/README.md).** These documents are kept as the record of v1.0, which the Python and Rust SDKs still implement.

This directory contains the complete v1.0 protocol specifications.

## Documents

| # | Document | Summary |
|---|---|---|
| 00 | [Overview](00-overview.md) | Protocol design principles, architecture, and system model |
| 01 | [.nota Format](01-nota-format.md) | Complete `.nota` file specification |
| 02 | [Resource Registry](02-resource-registry.md) | Resource types, registration, aliases |
| 03 | [Verification](03-verification.md) | Verification levels, quorum, attestations |
| 04 | [Staking](04-staking.md) | Validator tiers, bonding, rewards |
| 05 | [Slashing](05-slashing.md) | Dispute resolution, slash rules |
| 06 | [Fee Model](06-fee-model.md) | Fee types, burn, treasury, distribution |
| 07 | [Governance](07-governance.md) | NOTA token, veNOTA, voting |
| 08 | [Security](08-security.md) | Threat model, access control, mitigations |
| 09 | [Glossary](09-glossary.md) | Canonical term definitions |

## Key Parameters

All parameters below are authoritative for v1.0 implementations.

### Verification Quorum

| Level | Quorum | Threshold |
|---|---|---|
| BASIC | 3 validators | 67% (6700 bps) |
| ENHANCED | 7 validators | 75% (7500 bps) |
| INSTITUTIONAL | 15 validators | 75% (7500 bps) |

### Validator Tiers

| Tier | Min Stake | Daily Limit | Slash Rate | Reward Multiplier |
|---|---|---|---|---|
| BASIC | 10,000 NOTA | 100 | 25% | 1.0x |
| PROFESSIONAL | 50,000 NOTA | 500 | 35% | 1.5x |
| ENTERPRISE | 250,000 NOTA | 2,500 | 50% | 2.5x |
| INSTITUTIONAL | 1,000,000 NOTA | Unlimited | 75% | 4.0x |

### Economic Parameters

| Parameter | Value |
|---|---|
| Unbonding period | 14 days |
| Default burn rate | 10% (1000 bps) |
| Maximum burn rate | 50% (5000 bps) |
| Default treasury rate | 20% (2000 bps) |
| Maximum treasury rate | 50% (5000 bps) |

### Fees

| Fee Type | BASIC | ENHANCED | INSTITUTIONAL |
|---|---|---|---|
| Verification fee | 100 NOTA | 500 NOTA | 2,000 NOTA |

### Dispute Bonds

| Level | Bond |
|---|---|
| BASIC | 1,000 NOTA |
| ENHANCED | 5,000 NOTA |
| INSTITUTIONAL | 25,000 NOTA |
