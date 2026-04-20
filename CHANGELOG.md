# Changelog

All notable changes to the Notareum Protocol specifications are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [1.0.0] -- 2026-02-01

### Added

- `00-overview.md`: Protocol overview, design principles, and system architecture.
- `01-nota-format.md`: Complete `.nota` file format specification (JSON-based schema, all fields, content types, MIME type, signature scheme).
- `02-resource-registry.md`: Resource registration, six resource types, identifier encoding, alias system, on-chain anchoring.
- `03-verification.md`: Verification protocol, three verification levels, quorum rules (3/7/15), approval thresholds (67%/75%), attestation lifecycle, consensus resolution.
- `04-staking.md`: Four validator tiers (Basic/Professional/Enterprise/Institutional), stake minimums (10K/50K/250K/1M NOTA), unbonding period (14 days), daily verification limits, reward multipliers.
- `05-slashing.md`: Dispute submission, bond amounts, slash rates per tier (25%/35%/50%/75%), resolution verdicts, reporter reward (10% of slashed), burn mechanics.
- `06-fee-model.md`: Three fee types (verification/alias/dispute bond), burn rate (default 10%, max 50%), treasury allocation (default 20%), validator reward distribution.
- `07-governance.md`: NOTA token supply (1B), veNOTA vote-escrow system, lock periods (91 days to 1461 days), voting power formula (up to 10x), governance parameter categories.
- `08-security.md`: Threat model, smart contract architecture, access control roles, attack vectors and mitigations, emergency procedures.
- `09-glossary.md`: Canonical definitions for all protocol terms.

### Protocol Parameters (v1.0)

| Parameter | Value |
|---|---|
| Initial NOTA supply | 1,000,000,000 |
| Quorum BASIC | 3 validators |
| Quorum ENHANCED | 7 validators |
| Quorum INSTITUTIONAL | 15 validators |
| Threshold BASIC | 67% (6700 bps) |
| Threshold ENHANCED/INSTITUTIONAL | 75% (7500 bps) |
| Min stake BASIC | 10,000 NOTA |
| Min stake PROFESSIONAL | 50,000 NOTA |
| Min stake ENTERPRISE | 250,000 NOTA |
| Min stake INSTITUTIONAL | 1,000,000 NOTA |
| Unbonding period | 14 days |
| Default burn rate | 10% (1000 bps) |
| Max burn rate | 50% (5000 bps) |
| Default treasury rate | 20% (2000 bps) |
| veNOTA min lock | 91 days (~3 months) |
| veNOTA max lock | 1,461 days (4 years) |
| veNOTA max multiplier | 10x |
