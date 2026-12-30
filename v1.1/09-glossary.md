# 09 -- Glossary

Canonical definitions for all terms used in the Notareum Protocol specifications. When a term appears in ALL CAPS in a spec document it refers to these definitions.

---

**Alias**: A name such as `alice.nota`, bound in the `NotareumNotaRegistry` to a `(resourceId, issuer)` pair. Lowercase ASCII with a mandatory `.nota` suffix. Registered by minting a file that carries it, for `aliasFee` NOTA. Permanent and not transferable. Resolves to that issuer's head file for the resource. See [02-resource-registry].

**Annex**: Any revision of a `.nota` file after revision 0. Carries cached snapshots of registry state (`STAT`). Append-only; never alters the minted body. See [01-nota-format].

**Attestation**: A vote submitted by a validator on a pending social verification request, indicating approval (`true`) or rejection (`false`). See [03-verification].

**BASIC (tier)**: The lowest validator tier, requiring a minimum stake of 10,000 NOTA. Allows up to 100 verifications per day, subject to a 25% slash rate on disputes. See [04-staking].

**BASIC (verification level)**: The lowest verification level, requiring a 3-validator quorum with 67% approval threshold and a fee of 100 NOTA. See [03-verification].

**Bond**: NOTA tokens posted by a dispute reporter. Returned plus a 10% reward on a guilty verdict; burned on an innocent verdict. See [05-slashing].

**Burn Rate**: The percentage of collected protocol fees permanently removed from supply. Default 10% (1000 bps); maximum 50% (5000 bps). Governance-adjustable. See [06-fee-model].

**Byzantine Fault Tolerance**: The system's ability to reach correct consensus despite some validators behaving maliciously or failing. The 15-validator INSTITUTIONAL quorum achieves failure probability < 3.05e-20 at 5% individual failure rate. See [03-verification].

**Canonical File**: The file holding a resource's canonical slot: its socially verified (`VERIFIED`), unexpired file, returned by `canonicalOf(resourceId)`. See [02-resource-registry].

**Chain ID**: EIP-155 integer identifier for an EVM-compatible blockchain network. Used in resource ID computation. See [02-resource-registry].

**Conformance Gate**: The `NotareumConformanceGate` contract. Validates the content layer of every mint on-chain: format, field grammar, text safety, signature, uniqueness, and denylist. See [10-conformance-gate].

**Container**: The binary structure of a `.nota` file: header, numbered objects, cross-reference tables, and trailers, arranged in revisions. See [01-nota-format].

**Content Layer**: The `CONT` object of a `.nota` file: a JSON object stating the resource, chain, issuer, and validity period. Hashed as EIP-712 typed data to give the `notaId`. See [01-nota-format].

**Content Report**: A bonded challenge to a minted file, submitted to `NotareumSlashingManager`. If upheld, the file is revoked and its resource or issuer may be denylisted. See [05-slashing].

**Content Safety Rules**: The deterministic character-level rules (T1 through T6) that every string in a `.nota` file must satisfy. Enforced by the gate at mint and by every reader at parse. See [10-conformance-gate].

**Control Proof**: The gate's on-chain finding about whether the issuer controls the resource. `SELF` when established on-chain; `CLAIMED` otherwise. See [10-conformance-gate].

**Daily Limit**: The maximum number of verification attestations a validator may submit per calendar day. Limits: BASIC=100, PROFESSIONAL=500, ENTERPRISE=2,500, INSTITUTIONAL=unlimited. See [04-staking].

**Dispute**: A formal allegation of validator misconduct submitted to `NotareumSlashingManager`. Resolved as GUILTY, INNOCENT, or DISMISSED. Distinct from a content report. See [05-slashing].

**Dispute Level**: Determines the bond amount for a dispute: BASIC (1,000 NOTA), ENHANCED (5,000 NOTA), INSTITUTIONAL (25,000 NOTA). Determined by the accused validator's tier. See [05-slashing].

**Draft**: Content that has not been minted. A draft is not a `.nota` file and MUST NOT be distributed as one. See [10-conformance-gate].

**ENHANCED (verification level)**: The middle verification level, requiring 7-validator quorum with 75% approval threshold and a fee of 500 NOTA. See [03-verification].

**ENTERPRISE (tier)**: The third validator tier, requiring a minimum stake of 250,000 NOTA. Allows up to 2,500 verifications per day, subject to a 50% slash rate. See [04-staking].

**Fee Manager**: The `NotareumFeeManager` contract responsible for collecting protocol fees and distributing them across burn, treasury, and validators. See [06-fee-model].

**Global Identity Registry**: The on-chain `NotareumNotaRegistry`: one record per minted file, plus the canonical file and alias for each resource. Authoritative source of truth for file status. See [02-resource-registry].

**Head**: An issuer's current live file for a resource, returned by `headOf(resourceId, issuer)`. See [02-resource-registry].

**INSTITUTIONAL (tier)**: The highest validator tier, requiring a minimum stake of 1,000,000 NOTA. No daily verification limit, subject to a 75% slash rate. See [04-staking].

**INSTITUTIONAL (verification level)**: The highest verification level, requiring 15-validator quorum with 75% approval threshold and a fee of 2,000 NOTA. See [03-verification].

**Issuer**: The account that signs a file's content and owns its registry record. Named by `issuer.account`; fixed at mint. See [01-nota-format].

**Mint**: The transaction that creates a `.nota` file: `mint(nota, metadata, signature)` on the registry. Passes the content through the Conformance Gate and writes the registry record. See [10-conformance-gate].

**Nota**: Short for "notarization" or the `.nota` format. Also the name of the native protocol token ($NOTA).

**NOTA**: The native ERC-20 utility and governance token of the Notareum Protocol. Initial supply: 1,000,000,000. See [07-governance].

**.nota file**: A binary container conforming to [01-nota-format], holding a JSON content layer, the issuer's signature, and the receipt of the mint that created it. Every `.nota` file has a registry record.

**notaId**: The `bytes32` identity of a minted file: the EIP-712 digest of its content layer under the registry's domain. See [01-nota-format].

**PROFESSIONAL (tier)**: The second validator tier, requiring a minimum stake of 50,000 NOTA. Allows up to 500 verifications per day, subject to a 35% slash rate. See [04-staking].

**Quorum**: The minimum number of validator attestations required before a verification request can resolve. BASIC=3, ENHANCED=7, INSTITUTIONAL=15. See [03-verification].

**Receipt**: The `RCPT` object of a `.nota` file. Locates the mint transaction and names the registry, `notaId`, `resourceId`, ruleset, and control proof. A locator, not a proof. See [01-nota-format].

**Registered**: The status of a file that has been minted and not socially verified. Means the file passed the Conformance Gate. Replaces v1.0's UNVERIFIED. See [02-resource-registry].

**Registry Verification**: Confirmation that a file is a genuine minted file: its content passed the Conformance Gate at mint, and its record can be read from the registry by anyone. Automatic for every file, and distinct from social verification. See [01-nota-format].

**Resource**: A blockchain entity (address, transaction, contract, IPFS CID, NFT, or metadata) that one or more `.nota` files describe.

**Resource ID**: The deterministic `bytes32` identifier for a resource, computed as `keccak256(abi.encodePacked(uint8(resourceType), uint256(chainId), bytes(identifier)))`. Identifies a resource, where `notaId` identifies a file. See [02-resource-registry].

**Resource Type**: One of six categories: ADDRESS (0), TRANSACTION (1), CONTRACT (2), IPFS (3), NFT (4), METADATA (5). See [02-resource-registry].

**Revision**: A run of objects in a `.nota` file ending in a cross-reference table and a trailer. Revision 0 is the minted body; later revisions are annexes. See [01-nota-format].

**RFC 2119**: Internet RFC defining the meaning of keywords MUST, SHOULD, MAY, MUST NOT, SHOULD NOT in specification documents. All Notareum protocol specs use RFC 2119 language.

**Ruleset**: The version number of the Conformance Gate rules a file passed at mint. Stored in the registry record and in the file's receipt. See [10-conformance-gate].

**Slashing**: The reduction of a validator's staked NOTA as a penalty for misconduct. The reporter receives 10% of the slashed tokens and the rest is burned. Rates: BASIC=25%, PROFESSIONAL=35%, ENTERPRISE=50%, INSTITUTIONAL=75%. See [05-slashing].

**Social Verification**: Verification of a minted file by the Verification Engine: independent staked validators check the file and reach quorum. Optional. Called simply verification in v1.0. See [03-verification].

**Socially Verified**: The state of a file that has completed social verification. Its registry status is `VERIFIED`, at the level of the request that verified it. See [03-verification].

**Succession**: Replacing a minted file by minting a new one whose `supersedes` names it. The only way to change a file's content. See [02-resource-registry].

**Threshold**: The minimum approval percentage required to resolve a verification as VERIFIED. BASIC=67% (6700 bps), ENHANCED/INSTITUTIONAL=75% (7500 bps). See [03-verification].

**Tier**: A validator classification (BASIC, PROFESSIONAL, ENTERPRISE, INSTITUTIONAL) automatically assigned based on staked NOTA amount. Determines daily limits, slash rate, and reward multiplier. See [04-staking].

**Treasury**: The protocol's multi-sig wallet or governance-controlled contract receiving treasury-allocated fees. Default treasury allocation: 20% of collected fees. See [06-fee-model].

**Unbonding Period**: The mandatory 14-day waiting period between requesting an unstake and receiving tokens. Prevents validators from immediately exiting after misbehaving. See [04-staking].

**Universal Transfer Interface (UTI)**: The overarching concept introduced by the Notareum Protocol: a standard for sharing and verifying blockchain resources as portable, cryptographically signed, registry-backed files.

**Upgrade**: Replacing the code behind a contract's proxy with `upgradeToAndCall`. The address and the stored state stay, so every `notaId` stays valid. Restricted to `ROLE_UPGRADER`, with an execution delay of at least 7 days. See [07-governance] and [08-security].

**Validator**: An entity with at least 10,000 NOTA staked in `NotareumValidatorStaking`, eligible to submit attestations on verification requests. See [04-staking].

**veNOTA**: Vote-escrowed NOTA. ERC-721 NFT positions representing locked NOTA with time-decaying voting power (1x at 91-day minimum lock, up to 10x at 4-year maximum lock). See [07-governance].

**Verification Engine**: The `NotareumVerificationEngine` contract, which performs social verification: it manages request lifecycle, collects attestations, applies quorum rules, and updates file status in the registry. See [03-verification].

**Verification Level**: The tier of social verification applied to a file: BASIC, ENHANCED, or INSTITUTIONAL. Determines quorum size, approval threshold, and fee. See [03-verification].

**Verification Status**: The registry state of a file: REGISTERED, PENDING, VERIFIED, DISPUTED, REVOKED, or SUPERSEDED. See [02-resource-registry] and [03-verification].

**Whitepaper**: "The Notareum Protocol: A Universal Transfer Interface for Verified Blockchain Resource Sharing." The foundational research document from which these specifications are derived.
