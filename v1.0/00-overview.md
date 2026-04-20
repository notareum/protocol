# 00 -- Protocol Overview

## Abstract

The Notareum Protocol is an open standard for a Universal Transfer Interface (UTI) that enables verifiable, portable sharing of blockchain resources. It defines the `.nota` file format as a cryptographically signed container, a decentralized verification engine with staking-based consensus, and a token economic model governing validator incentives and protocol sustainability.

## Motivation

Blockchain ecosystems suffer from a fundamental resource-sharing problem: users exchange wallet addresses, contract references, transaction receipts, and other identifiers through unverified channels (messaging apps, email, screenshots). This creates three persistent hazards:

1. **Error propagation**: manual entry mistakes or malicious address substitution result in irreversible asset loss.
2. **Lack of semantic context**: hexadecimal strings are unintelligible to humans, offering no contextual verification.
3. **Absence of trust anchors**: no standard exists for verifiable association between a resource and its intended identity.

Partial solutions (ENS naming, QR codes, WalletConnect) address fragments of the problem but none provides a complete, chain-agnostic, verifiable portability layer. The Notareum Protocol addresses this gap.

## Specification

### System Model

Formally, the Notareum system is represented as a tuple:

```
N = (U, V, F, Sigma, Gamma)
```

Where:
- `U`: the set of users submitting `.nota` resources
- `V`: the validator set
- `F: U -> R`: the mapping from users to registered resources
- `Sigma`: the set of cryptographic signatures
- `Gamma`: the governance and slashing ruleset

### Design Principles

The protocol MUST adhere to five core principles:

1. **Chain Agnostic**: implementations MUST support all major blockchain networks, including EVM-compatible chains, Bitcoin, Solana, Cosmos ecosystem, and Layer 2 solutions.
2. **Human Readable**: the `.nota` format MUST be both machine-parseable and human-inspectable.
3. **Cryptographically Verifiable**: every `.nota` file MUST include a digital signature proving ownership and authenticity.
4. **Extensible**: schema versioning and optional fields MUST allow future enhancements without breaking backward compatibility.
5. **Lightweight**: the format SHOULD produce files of 1-2 KB typical size, enabling sharing via messaging apps, email, QR codes, and NFC.

### Architecture Layers

The protocol is composed of four architectural layers:

#### Layer 1 -- File Format

The `.nota` file format ([01-nota-format]) is the foundational primitive. It is a JSON document that encodes a blockchain resource with cryptographic signatures, metadata, and verification state. Files are portable, self-contained, and verifiable without network access (for signature verification) or with network access (for on-chain verification status).

#### Layer 2 -- Resource Registry

The Global Identity Registry ([02-resource-registry]) is an on-chain mapping from resource IDs to verified resource metadata. A resource ID is computed as:

```
resourceId = keccak256(abi.encodePacked(uint8(resourceType), uint256(chainId), bytes(identifier)))
```

This deterministic computation enables any party to independently derive the canonical ID for any resource. Aliases (human-readable names such as `alice.nota`) are optionally registerable for a NOTA fee and mapped to resource IDs on-chain.

#### Layer 3 -- Verification Engine

The Verification Engine ([03-verification]) provides decentralized trust through staked validator consensus. Validators stake NOTA tokens and submit attestations on pending verification requests. Consensus follows quorum rules with Byzantine fault tolerance. See [04-staking] for validator economics and [05-slashing] for penalty mechanics.

#### Layer 4 -- Governance and Economics

The `$NOTA` token ([07-governance]) powers every aspect of protocol operation: validator staking, verification fees, alias registration, dispute bonds, and governance participation via vote-escrowed veNOTA. Fee economics are specified in [06-fee-model].

### Component Contracts

The protocol's on-chain components are organized into four groups:

**Core**:
- `NotareumNotaRegistry`: resource registration and alias management
- `NotareumVerificationEngine`: verification request lifecycle and consensus
- `NotareumAccessManager`: role-based access control across all contracts

**Token**:
- `NotareumNOTAToken`: ERC-20 governance and utility token (1B initial supply)
- `NotareumVeNOTA`: ERC-721 vote-escrow positions

**Economics**:
- `NotareumValidatorStaking`: validator staking, tier management, unbonding
- `NotareumFeeManager`: fee collection, burn, treasury, validator distribution

**Dispute**:
- `NotareumSlashingManager`: dispute reporting and resolution

### Trust Model

Let `P_err` denote the probability of sending funds to an incorrect address. In legacy copy-paste workflows:

```
P_err_legacy = P_input + P_spoof
```

After `.nota` integration with validator trust coefficient `V_t`:

```
P_err_nota = (1 - V_t) * P_spoof
```

At `V_t = 0.98`, error probability reduces by over 98% relative to legacy modes.

## Security Considerations

This overview describes the architectural commitments that establish the security posture of the protocol. Detailed threat modeling is found in [08-security].

The key security properties are:
- **Byzantine fault tolerance**: quorum consensus with 15 validators achieves failure probability `< 3.05e-20` assuming 5% individual failure rate.
- **Economic security**: validator stakes create direct financial deterrence against misbehavior; slashing rates scale with tier (25% to 75%).
- **Access control**: all privileged operations are gated through `NotareumAccessManager` with named roles.
- **Emergency mechanisms**: all contracts support a pause function restricted to `ROLE_PAUSER`, enabling rapid response to exploits.
