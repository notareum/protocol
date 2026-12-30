# 00 -- Protocol Overview

## Abstract

The Notareum Protocol is an open standard for a Universal Transfer Interface (UTI) that enables verifiable, portable sharing of blockchain resources. It defines the `.nota` file format as a structured binary container with a JSON content layer, a mint transaction through which every file is created and registered on-chain, optional social verification by a decentralized engine of staked validators, and a token economic model governing validator incentives and protocol sustainability.

## Motivation

Blockchain ecosystems suffer from a fundamental resource-sharing problem: users exchange wallet addresses, contract references, transaction receipts, and other identifiers through unverified channels (messaging apps, email, screenshots). This creates three persistent hazards:

1. **Error propagation**: manual entry mistakes or malicious address substitution result in irreversible asset loss.
2. **Lack of semantic context**: hexadecimal strings are unintelligible to humans, offering no contextual verification.
3. **Absence of trust anchors**: no standard exists for verifiable association between a resource and its intended identity.

Partial solutions (ENS naming, QR codes, WalletConnect) address fragments of the problem but none provides a complete, chain-agnostic, verifiable portability layer. The Notareum Protocol addresses this gap.

### What v1.1 Changes

v1.0 defined a `.nota` file as a signed JSON document that could optionally be registered and then verified. v1.1 changes the workflow in two ways:

1. **The file is a real file type.** A `.nota` file is a binary container modeled on PDF's architecture: a magic header, numbered typed objects, a cross-reference table, a trailer, and append-only revisions. JSON remains the content layer inside it. See [01-nota-format].
2. **Creation goes through the contracts.** A file is created by a `mint` transaction. The registry's Conformance Gate validates the content on-chain against the protocol's rules, and a successful mint is the registry record. There is no such thing as an unregistered `.nota` file. See [10-conformance-gate].

That gives verification two stages. **Registry verification** is automatic: every file passed the gate, and any recipient can confirm a file against the registry. **Social verification** is optional: the issuer submits the file to the Verification Engine, where independent staked validators reach consensus on it ([03-verification]). Social verification is what v1.0 called verification; it keeps its levels, quorums, and fees.

## Specification

### System Model

Formally, the Notareum system is represented as a tuple:

```
N = (U, V, F, G, Sigma, Gamma)
```

Where:
- `U`: the set of issuers minting `.nota` files
- `V`: the validator set
- `F: U -> R`: the mapping from issuers to the resources their files describe
- `G`: the Conformance Gate, a predicate over content that every file satisfies
- `Sigma`: the set of cryptographic signatures
- `Gamma`: the governance and slashing ruleset

### Design Principles

The protocol MUST adhere to six core principles:

1. **Chain Agnostic**: implementations MUST support all major blockchain networks, including EVM-compatible chains, Bitcoin, Solana, Cosmos ecosystem, and Layer 2 solutions.
2. **Inspectable**: the content of a `.nota` file MUST be machine-parseable and readable by a person. The content layer is JSON, stored uncompressed and unencrypted.
3. **Cryptographically Verifiable**: every `.nota` file MUST carry the issuer's signature over its entire content.
4. **Registered by Construction**: every `.nota` file MUST have a registry record created by the same transaction that created the file.
5. **Inert and Unambiguous**: a `.nota` file MUST contain no active content and MUST have exactly one valid byte representation.
6. **Extensible and Lightweight**: versioned object types MUST allow future enhancements; a typical file SHOULD be under 2 KB, and any file can be shared by reference.

Principles 4 and 5 are new in v1.1. Principle 2 replaces v1.0's "Human Readable", which described a file that was nothing but JSON.

### File Lifecycle

```
compose --> preflight --> sign --> mint --[gate]--> REGISTERED      registry verification
                                                        |             (automatic, every file)
                                                        |
                                          request social verification
                                                        |
                                                     PENDING           social verification
                                                        |              (optional)
                                              validator quorum approves
                                                        |
                                                    VERIFIED
```

A draft that fails the gate never becomes a file. A file that passes is `REGISTERED` immediately, and anyone can verify it against the registry. Social verification is optional; a file that completes it has status `VERIFIED`.

### Architecture Layers

#### Layer 1 -- File Format

The `.nota` container ([01-nota-format]) is the foundational primitive. Revision 0 holds the content layer, optional metadata, the issuer's signature, and the registry receipt, and is immutable. Later revisions append cached snapshots of registry state without touching signed bytes. A file can be checked offline for integrity and authorship, and online for its registry status.

#### Layer 2 -- Registry and Conformance Gate

The Global Identity Registry ([02-resource-registry]) holds one record per minted file, keyed by `notaId`, and tracks for each resource which file is canonical. A resource ID is computed as:

```
resourceId = keccak256(abi.encodePacked(uint8(resourceType), uint256(chainId), bytes(identifier)))
```

The Conformance Gate ([10-conformance-gate]) is invoked by every mint. It enforces the format, a set of deterministic content safety rules, the issuer's signature, and a denylist. Aliases (human-readable names such as `alice.nota`) are registered at mint for a NOTA fee.

#### Layer 3 -- Social Verification

The Verification Engine ([03-verification]) provides social verification: decentralized trust through staked validator consensus on the questions the gate cannot answer: existence, control, identity, and safety. See [04-staking] for validator economics and [05-slashing] for penalties and content reports.

#### Layer 4 -- Governance and Economics

The `$NOTA` token ([07-governance]) powers validator staking, verification fees, alias registration, dispute bonds, and governance participation via vote-escrowed veNOTA. Fee economics are specified in [06-fee-model].

### Component Contracts

**Core**:
- `NotareumNotaRegistry`: minting, file records, succession, canonical files, aliases
- `NotareumConformanceGate`: on-chain content validation at mint (new in v1.1)
- `NotareumVerificationEngine`: social verification request lifecycle and consensus
- `NotareumAccessManager`: role-based access control across all contracts

**Token**:
- `NotareumNOTAToken`: ERC-20 governance and utility token (1B initial supply)
- `NotareumVeNOTA`: ERC-721 vote-escrow positions

**Economics**:
- `NotareumValidatorStaking`: validator staking, tier management, unbonding
- `NotareumFeeManager`: fee collection, burn, treasury, validator distribution

**Dispute**:
- `NotareumSlashingManager`: validator disputes and content reports

### Trust Model

Let `P_err` denote the probability of sending funds to an incorrect address. In legacy copy-paste workflows:

```
P_err_legacy = P_input + P_spoof
```

A `.nota` file removes `P_input`: nothing is retyped, and the container's integrity checks detect corruption. What remains is substitution, and how much of it remains depends on what the recipient's reader has established:

```
P_err_nota = (1 - V_t) * P_spoof
```

where `V_t` is the trust coefficient of the file's position:

| Position | What bounds `V_t` |
|---|---|
| Registered, control `CLAIMED` | The gate only. `V_t` is low: the file is well-formed and signed, and anyone could have minted it. |
| Registered, control `SELF` | The address in the file signed the file. Substitution requires the recipient to accept a different, equally self-signed file. |
| Socially verified | Validator consensus. At `V_t = 0.98`, error probability reduces by over 98% relative to legacy modes. |

## Security Considerations

This overview describes the architectural commitments that establish the security posture of the protocol. Detailed threat modeling is found in [08-security].

The key security properties are:
- **Byzantine fault tolerance**: quorum consensus with 15 validators achieves failure probability `< 3.05e-20` assuming 5% individual failure rate.
- **Economic security**: validator stakes create direct financial deterrence against misbehavior; slashing rates scale with tier (25% to 75%).
- **Admission control**: no content becomes a `.nota` file without passing the Conformance Gate, and readers re-apply the same rules when parsing.
- **Honest states**: a reader never presents a file as registered before checking the registry, and never presents a registered file as socially verified.
- **Access control**: all privileged operations are gated through `NotareumAccessManager` with named roles.
- **Delayed upgrades**: seven of the nine contracts are upgradeable, by one dedicated role and only after a public delay of at least 7 days.
- **Emergency mechanisms**: all contracts support a pause function restricted to `ROLE_PAUSER`, enabling rapid response to exploits.
