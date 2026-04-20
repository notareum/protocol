# 09 -- Glossary

Canonical definitions for all terms used in the Notareum Protocol specifications. When a term appears in ALL CAPS in a spec document it refers to these definitions.

---

**Alias**: A human-readable string (e.g., `"alice.nota"`) registered in the `NotareumNotaRegistry` and mapped to a resource ID. Aliases are globally unique, cost `aliasFee` NOTA to register, and cannot be transferred. See [02-resource-registry].

**Attestation**: A vote submitted by a validator for a pending verification request, indicating approval (`true`) or rejection (`false`). See [03-verification].

**BASIC (tier)**: The lowest validator tier, requiring a minimum stake of 10,000 NOTA. Allows up to 100 verifications per day, subject to a 25% slash rate on disputes. See [04-staking].

**BASIC (verification level)**: The lowest verification level, requiring a 3-validator quorum with 67% approval threshold and a fee of 100 NOTA. See [03-verification].

**Bond**: NOTA tokens posted by a dispute reporter. Returned plus a 10% reward on a guilty verdict; burned on an innocent verdict. See [05-slashing].

**Burn Rate**: The percentage of collected protocol fees permanently removed from supply. Default 10% (1000 bps); maximum 50% (5000 bps). Governance-adjustable. See [06-fee-model].

**Byzantine Fault Tolerance**: The system's ability to reach correct consensus despite some validators behaving maliciously or failing. The 15-validator INSTITUTIONAL quorum achieves failure probability < 3.05e-20 at 5% individual failure rate. See [03-verification].

**Chain ID**: EIP-155 integer identifier for an EVM-compatible blockchain network. Used in resource ID computation. See [02-resource-registry].

**Daily Limit**: The maximum number of verification attestations a validator may submit per calendar day. Limits: BASIC=100, PROFESSIONAL=500, ENTERPRISE=2,500, INSTITUTIONAL=unlimited. See [04-staking].

**Dispute**: A formal allegation of validator misconduct submitted to `NotareumSlashingManager`. Resolved as GUILTY, INNOCENT, or DISMISSED. See [05-slashing].

**Dispute Level**: Determines the bond amount for a dispute: BASIC (1,000 NOTA), ENHANCED (5,000 NOTA), INSTITUTIONAL (25,000 NOTA). Determined by the accused validator's tier. See [05-slashing].

**ENHANCED (verification level)**: The middle verification level, requiring 7-validator quorum with 75% approval threshold and a fee of 500 NOTA. See [03-verification].

**ENTERPRISE (tier)**: The third validator tier, requiring a minimum stake of 250,000 NOTA. Allows up to 2,500 verifications per day, subject to a 50% slash rate. See [04-staking].

**Fee Manager**: The `NotareumFeeManager` contract responsible for collecting protocol fees and distributing them across burn, treasury, and validators. See [06-fee-model].

**Global Identity Registry**: The on-chain `NotareumNotaRegistry` mapping resource IDs to verified resource records. Authoritative source of truth for resource verification status. See [02-resource-registry].

**INSTITUTIONAL (tier)**: The highest validator tier, requiring a minimum stake of 1,000,000 NOTA. No daily verification limit, subject to a 75% slash rate. See [04-staking].

**INSTITUTIONAL (verification level)**: The highest verification level, requiring 15-validator quorum with 75% approval threshold and a fee of 2,000 NOTA. See [03-verification].

**Nota**: Short for "notarization" or the `.nota` format. Also the name of the native protocol token ($NOTA).

**.nota file**: A JSON document conforming to the `.nota` file format specification, containing a blockchain resource with cryptographic signature and optional verification metadata. See [01-nota-format].

**NOTA**: The native ERC-20 utility and governance token of the Notareum Protocol. Initial supply: 1,000,000,000. See [07-governance].

**Proof Hash**: A `bytes32` on-chain commitment to off-chain proof material associated with a resource. Provides tamper-evidence for proofs stored externally. See [02-resource-registry].

**PROFESSIONAL (tier)**: The second validator tier, requiring a minimum stake of 50,000 NOTA. Allows up to 500 verifications per day, subject to a 35% slash rate. See [04-staking].

**Quorum**: The minimum number of validator attestations required before a verification request can resolve. BASIC=3, ENHANCED=7, INSTITUTIONAL=15. See [03-verification].

**Resource**: A blockchain entity (address, transaction, contract, IPFS CID, NFT, or metadata) registered in the Global Identity Registry.

**Resource ID**: The deterministic `bytes32` identifier for a resource, computed as `keccak256(abi.encodePacked(uint8(resourceType), uint256(chainId), bytes(identifier)))`. See [02-resource-registry].

**Resource Type**: One of six categories: ADDRESS (0), TRANSACTION (1), CONTRACT (2), IPFS (3), NFT (4), METADATA (5). See [02-resource-registry].

**RFC 2119**: Internet RFC defining the meaning of keywords MUST, SHOULD, MAY, MUST NOT, SHOULD NOT in specification documents. All Notareum protocol specs use RFC 2119 language.

**Slashing**: The reduction of a validator's staked NOTA as a penalty for misconduct. Slashed tokens are burned. Rates: BASIC=25%, PROFESSIONAL=35%, ENTERPRISE=50%, INSTITUTIONAL=75%. See [05-slashing].

**Tier**: A validator classification (BASIC, PROFESSIONAL, ENTERPRISE, INSTITUTIONAL) automatically assigned based on staked NOTA amount. Determines daily limits, slash rate, and reward multiplier. See [04-staking].

**Threshold**: The minimum approval percentage required to resolve a verification as VERIFIED. BASIC=67% (6700 bps), ENHANCED/INSTITUTIONAL=75% (7500 bps). See [03-verification].

**Treasury**: The protocol's multi-sig wallet or governance-controlled contract receiving treasury-allocated fees. Default treasury allocation: 20% of collected fees. See [06-fee-model].

**Unbonding Period**: The mandatory 14-day waiting period between requesting an unstake and receiving tokens. Prevents validators from immediately exiting after misbehaving. See [04-staking].

**Universal Transfer Interface (UTI)**: The overarching concept introduced by the Notareum Protocol: a standard for sharing and verifying blockchain resources as portable, cryptographically signed files.

**Validator**: An entity with at least 10,000 NOTA staked in `NotareumValidatorStaking`, eligible to submit attestations on verification requests. See [04-staking].

**Verification Engine**: The `NotareumVerificationEngine` contract that manages verification request lifecycle, collects attestations, applies quorum rules, and updates resource status in the registry. See [03-verification].

**Verification Level**: The tier of verification applied to a resource request: BASIC, ENHANCED, or INSTITUTIONAL. Determines quorum size, approval threshold, and fee. See [03-verification].

**Verification Status**: The current state of a resource's verification: UNVERIFIED, PENDING, VERIFIED, DISPUTED, or REVOKED. See [02-resource-registry] and [03-verification].

**veNOTA**: Vote-escrowed NOTA. ERC-721 NFT positions representing locked NOTA with time-decaying voting power (1x at 91-day minimum lock, up to 10x at 4-year maximum lock). See [07-governance].

**Whitepaper**: "The Notareum Protocol: A Universal Transfer Interface for Verified Blockchain Resource Sharing." The foundational research document from which these specifications are derived.
