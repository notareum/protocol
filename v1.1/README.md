# Notareum Protocol v1.1

**Status: active.** v1.1 is the current version of the protocol and supersedes [v1.0](../v1.0/README.md). The reference [contracts](https://github.com/notareum/contracts), [`core`](https://github.com/notareum/core), and the TypeScript SDK 2.x implement it, except for the rules that the [changelog](../CHANGELOG.md) lists under "Specified, not yet implemented". The Python and Rust SDKs still implement v1.0. The parameter values introduced here are initial values. They have not been put to a governance vote, and governance can change them within the limits in [07](07-governance.md).

## What Changed from v1.0

1. **The `.nota` file is a structured binary container**, modeled on PDF's architecture, with JSON as the content layer. It was a bare JSON document. See [01](01-nota-format.md).
2. **A file is created by minting it.** The mint transaction passes the content through the on-chain Conformance Gate and writes the registry record. Every `.nota` file is registered; there are no unregistered files. See [10](10-conformance-gate.md) and [02](02-resource-registry.md).
3. **Verification has two stages.** Registry verification is automatic: every file passed the gate and can be confirmed against the registry by anyone. **Social verification** is the optional second stage: the Verification Engine, in which staked validators reach consensus on a file. It is what v1.0 called verification, with the same levels, quorums, and fees. See [03](03-verification.md).
4. **Content reports** allow a minted file to be challenged and revoked. See [05](05-slashing.md).
5. **Seven of the nine contracts are upgradeable**, by one dedicated role and only after a public delay of at least 7 days. In v1.0 no contract was. See [07](07-governance.md) and [08](08-security.md).

v1.1 files are not readable by v1.0 parsers, and v1.0 JSON documents are not valid v1.1 files. v1.0 documents can be imported as drafts and minted. See the compatibility note in the [changelog](../CHANGELOG.md).

## Documents

| # | Document | Summary | v1.1 |
|---|---|---|---|
| 00 | [Overview](00-overview.md) | Design principles, lifecycle, architecture, system model | Revised |
| 01 | [.nota Format](01-nota-format.md) | Container layout, content layer, signature, receipt, reader trust rules | Rewritten |
| 02 | [Resource Registry](02-resource-registry.md) | File records, status, succession, canonical files, aliases | Rewritten |
| 03 | [Social Verification](03-verification.md) | The Verification Engine: levels, quorum, validator checks, attestations | Revised |
| 04 | [Staking](04-staking.md) | Validator tiers, bonding, rewards | Unchanged |
| 05 | [Slashing](05-slashing.md) | Validator disputes, content reports, slash rules | Extended |
| 06 | [Fee Model](06-fee-model.md) | Fee types, burn, treasury, distribution | Extended |
| 07 | [Governance](07-governance.md) | NOTA token, veNOTA, voting, parameters | Extended |
| 08 | [Security](08-security.md) | Threat model, access control, mitigations | Extended |
| 09 | [Glossary](09-glossary.md) | Canonical term definitions | Revised |
| 10 | [Minting and the Conformance Gate](10-conformance-gate.md) | Mint flow, gate rules, content safety rules, reconstruction | New |

[`examples/`](examples/) holds two sample files and the script that generates and re-reads them. [`media-type/`](media-type/) holds the IANA registration application for the `.nota` media type and the definitions that let servers and operating systems recognize it. [`internet-draft/`](internet-draft/) holds an Internet-Draft, [posted to the IETF](https://datatracker.ietf.org/doc/draft-notareum-nota-format/) on 2026-12-16, that specifies the format for the IETF and requests `application/nota`.

## Key Parameters

### File Format

| Parameter | Value |
|---|---|
| Magic number | `89 4E 4F 54 41 0D 0A 1A 0A` |
| Media type | `application/vnd.notareum.nota` |
| Maximum file size | 65,536 bytes |
| Maximum content layer | 4,096 bytes |
| Maximum metadata | 32,768 bytes |
| Content schema version | `"1.1"` |
| EIP-712 domain | name `Notareum`, version `1.1` |

### Minting (initial values)

| Parameter | Value |
|---|---|
| `mintFee` | 0 NOTA initially; hard cap 10 NOTA |
| `MINT_WINDOW` | 24 hours |
| `MAX_CLOCK_SKEW` | 15 minutes |
| Gate ruleset | 1 |
| `MAX_SIGNATURE_BYTES` | 4,096 |
| Gate replacement | `ROLE_GATE_ADMIN`, 7-day execution delay |
| Contract upgrades | `ROLE_UPGRADER`, 7-day execution delay |
| `requestTimeout` (social verification) | 7 days; governance may set 1 to 30 days |

### Social Verification Quorum (unchanged)

| Level | Quorum | Threshold | Fee |
|---|---|---|---|
| BASIC | 3 validators | 67% (6700 bps) | 100 NOTA |
| ENHANCED | 7 validators | 75% (7500 bps) | 500 NOTA |
| INSTITUTIONAL | 15 validators | 75% (7500 bps) | 2,000 NOTA |

### Validator Tiers (unchanged)

| Tier | Min Stake | Daily Limit | Slash Rate | Reward Multiplier |
|---|---|---|---|---|
| BASIC | 10,000 NOTA | 100 | 25% | 1.0x |
| PROFESSIONAL | 50,000 NOTA | 500 | 35% | 1.5x |
| ENTERPRISE | 250,000 NOTA | 2,500 | 50% | 2.5x |
| INSTITUTIONAL | 1,000,000 NOTA | Unlimited | 75% | 4.0x |

### Economic Parameters (unchanged)

| Parameter | Value |
|---|---|
| Unbonding period | 14 days |
| Default burn rate | 10% (1000 bps) |
| Maximum burn rate | 50% (5000 bps) |
| Default treasury rate | 20% (2000 bps) |
| Maximum treasury rate | 50% (5000 bps) |

### Bonds

| Type | Bond |
|---|---|
| Validator dispute, BASIC | 1,000 NOTA |
| Validator dispute, ENHANCED | 5,000 NOTA |
| Validator dispute, INSTITUTIONAL | 25,000 NOTA |
| Content report | 1,000 NOTA |
