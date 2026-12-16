<p align="center">
  <a href="https://notareum.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/notareum/.github/main/assets/lockup_horizontal_dark.png" />
      <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/notareum/.github/main/assets/lockup_horizontal_light.png" />
      <img src="https://raw.githubusercontent.com/notareum/.github/main/assets/lockup_horizontal_light.png" alt="Notareum" width="320" />
    </picture>
  </a>
</p>

<h1 align="center">Notareum Protocol Specification</h1>

<p align="center">
  The versioned specification of the Notareum Protocol:<br />
  a Universal Transfer Interface for sharing blockchain resources as verified <code>.nota</code> files.
</p>

<p align="center">
  <a href="./v1.0/README.md"><img src="https://img.shields.io/badge/v1.0-stable-brightgreen" alt="v1.0 stable" /></a>
  <a href="./v1.1/README.md"><img src="https://img.shields.io/badge/v1.1-draft-orange" alt="v1.1 draft" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-green.svg" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/keywords-RFC%202119-lightgrey" alt="RFC 2119 keywords" />
</p>

<p align="center">
  <a href="https://notareum.com">Website</a> ·
  <a href="https://docs.notareum.com">Docs</a> ·
  <a href="https://notareum.com/whitepaper">Whitepaper</a> ·
  <a href="https://github.com/notareum/contracts">Contracts</a> ·
  <a href="https://github.com/notareum/notareum-ts-sdk">TypeScript SDK</a>
</p>

---

## What this repository is

This is the **constitutional document** of the Notareum Protocol. Every behavioural contract between its participants (issuers, validators, integrators, governance) is specified here. The smart contracts and SDKs implement these documents. Where an implementation and the specification disagree, the specification states the intent.

If you want to build on Notareum, start with the [docs](https://docs.notareum.com) or the [TypeScript SDK](https://github.com/notareum/notareum-ts-sdk). Come here when you need the exact rule: a byte layout, a state transition, a threshold, or the reason behind one.

## Versions

| Version | Status | What it specifies |
| --- | --- | --- |
| [**v1.0**](./v1.0/README.md) | Stable | A `.nota` file is a signed JSON document that can be registered and then verified by staked validators. |
| [**v1.1**](./v1.1/README.md) | Draft | A `.nota` file is a binary container, and it is created by minting it through the registry's Conformance Gate. Every file is registered from the moment it exists. Validator consensus becomes the optional second stage, named social verification. |

v1.1 is not wire-compatible with v1.0. A v1.0 parser cannot read a v1.1 file, and a v1.0 document is not a valid v1.1 file, though it can be imported as a draft and minted. The [changelog](./CHANGELOG.md) explains why the change is numbered 1.1 and lists what was added, changed, and removed.

### Who implements what

| Implementation | Protocol version |
| --- | --- |
| [`contracts`](https://github.com/notareum/contracts) | v1.1 draft |
| [`core`](https://github.com/notareum/core) | v1.1 draft, plus an importer for v1.0 documents |
| [`notareum-ts-sdk`](https://github.com/notareum/notareum-ts-sdk) 2.x | v1.1 draft |
| [`notareum-ts-sdk`](https://github.com/notareum/notareum-ts-sdk) 1.x | v1.0 |
| [`notareum-py-sdk`](https://github.com/notareum/notareum-py-sdk) | v1.0 |
| [`notareum-rs-sdk`](https://github.com/notareum/notareum-rs-sdk) | v1.0 |

Three rules in the v1.1 draft were written after the first implementation and are not enforced by the contracts yet. The changelog lists them under "Specified, not yet implemented".

## Documents

| # | Document | v1.0 | v1.1 |
| --- | --- | --- | --- |
| 00 | Overview: design principles, lifecycle, architecture | [read](./v1.0/00-overview.md) | [read](./v1.1/00-overview.md) |
| 01 | The `.nota` format | [read](./v1.0/01-nota-format.md) | [read](./v1.1/01-nota-format.md) |
| 02 | Resource registry | [read](./v1.0/02-resource-registry.md) | [read](./v1.1/02-resource-registry.md) |
| 03 | Verification (social verification in v1.1) | [read](./v1.0/03-verification.md) | [read](./v1.1/03-verification.md) |
| 04 | Staking | [read](./v1.0/04-staking.md) | [read](./v1.1/04-staking.md) |
| 05 | Slashing | [read](./v1.0/05-slashing.md) | [read](./v1.1/05-slashing.md) |
| 06 | Fee model | [read](./v1.0/06-fee-model.md) | [read](./v1.1/06-fee-model.md) |
| 07 | Governance | [read](./v1.0/07-governance.md) | [read](./v1.1/07-governance.md) |
| 08 | Security | [read](./v1.0/08-security.md) | [read](./v1.1/08-security.md) |
| 09 | Glossary | [read](./v1.0/09-glossary.md) | [read](./v1.1/09-glossary.md) |
| 10 | Minting and the Conformance Gate | | [read](./v1.1/10-conformance-gate.md) |

New to the protocol? Read the [v1.1 overview](./v1.1/00-overview.md) first, then [01](./v1.1/01-nota-format.md) and [10](./v1.1/10-conformance-gate.md). The [glossary](./v1.1/09-glossary.md) defines every term.

### Example files

[`v1.1/examples/`](./v1.1/examples/) holds two sample `.nota` files, one registered and one socially verified, with the script that generates them and reads them back. They are test vectors: [`core`](https://github.com/notareum/core) reproduces both byte for byte in its test suite. The registry address and transaction in them are placeholders. No mint was sent to produce them.

## Repository structure

```
protocol/
├── README.md
├── CHANGELOG.md
├── v1.0/
│   ├── README.md              Index and key parameters
│   └── 00-overview.md ... 09-glossary.md
├── v1.1/
│   ├── README.md              Index, key parameters, what changed from v1.0
│   ├── 00-overview.md ... 09-glossary.md
│   ├── 10-conformance-gate.md
│   ├── examples/              Sample .nota files and their generator
│   ├── media-type/            IANA application and system definitions for the media type
│   └── internet-draft/        Internet-Draft requesting application/nota
└── package.json
```

## Versioning

Versions are numbered MAJOR.MINOR.

- **MAJOR** changes break the `.nota` format, the consensus rules, or the economic parameters, and need a coordinated network upgrade.
- **MINOR** changes are backward-compatible additions: new resource types, optional fields, new verification levels.

Each version lives in its own directory. Older versions are never deleted. They stay as the authoritative record of what the protocol was.

## Conventions

The documents use the keywords of [RFC 2119](https://www.rfc-editor.org/rfc/rfc2119). In capitals they carry their defined meaning:

| Keyword | Meaning |
| --- | --- |
| **MUST**, **REQUIRED**, **SHALL** | An absolute requirement. |
| **MUST NOT**, **SHALL NOT** | An absolute prohibition. |
| **SHOULD**, **RECOMMENDED** | A strong recommendation. Deviating needs a documented reason. |
| **SHOULD NOT**, **NOT RECOMMENDED** | Strongly discouraged. |
| **MAY**, **OPTIONAL** | Truly optional. |

Documents cross-reference each other by number, for example `[03-verification]`.

## Contributing

1. **Discuss first.** Open an issue describing the change and its motivation before drafting.
2. **Branch.** Name it `spec/<version>-<short-description>`, for example `spec/v1.1-add-did-resource-type`.
3. **Follow the template.** Every document has an Abstract, a Motivation, a Specification, and Security Considerations, and uses RFC 2119 language.
4. **Cross-reference** the documents your change affects.
5. **Governance approval.** A change to a MAJOR parameter (quorum sizes, thresholds, token economics) needs a veNOTA governance vote. See [07-governance](./v1.1/07-governance.md).
6. **Update the changelog.** Every merged change is recorded in [CHANGELOG.md](./CHANGELOG.md).

## Contact

- Research: research@notareum.com
- Security: security@notareum.com

## License

[MIT](./LICENSE) © Notareum Labs
