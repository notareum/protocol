# IANA Media Type Registration: `application/vnd.notareum.nota`

**Status: submitted to IANA on 2026-12-15, awaiting review.** When IANA lists the type, replace this line with the registration date and the link to the entry.

This is the application for the `.nota` media type, in the template of [RFC 6838, section 5.6](https://www.rfc-editor.org/rfc/rfc6838#section-5.6). Each heading is a field of IANA's form at <https://www.iana.org/form/media-types>, in the form's order. The answers are the ones that were submitted.

A vendor-tree type needs no RFC. It goes straight to IANA and is checked by the media types reviewer, who may come back with questions by email. RFC 6838 encourages, but does not require, posting the application to media-types@iana.org for comment first.

A registered media type cannot be deleted, only marked obsolete, and it can be updated later by its change controller.

The submitter's name and email are not recorded here. If the reviewer asks for changes, update the answers below to match what is agreed.

## Application

### Type Name

application

### Subtype Name

Tree: Vendor Tree (vnd. prefix)

Name, without the prefix:

```
notareum.nota
```

### Required Parameters

N/A

### Optional Parameters

N/A

### Encoding Considerations

binary

Additional notes:

```
The format is a binary container. NUL octets and CR and LF octets outside CRLF sequences occur in every file.
```

### Security Considerations

```
Active content: the format contains no active or executable content. It has no scripts, macros, actions or embedded files, and the set of object types is fixed by the specification.

Integrity and authenticity: a file describes a blockchain resource, such as a payment address, so a recipient who acts on an altered or forged file can lose funds. CRC-32 values and a Keccak-256 digest in the file detect corruption only; anyone can compute them. Authenticity comes from two sources. The issuer signs the content layer, and through a hash the optional metadata, with EIP-712 typed-data signing. The file also carries a receipt naming a record in an on-chain registry. The receipt is a locator and proves nothing by itself: it can be fabricated, and it can name a registry controlled by an attacker. A reader must query the record, and must do so only on registries it already trusts, before presenting a file as registered. Status snapshots appended to a file are not signed and may be out of date.

Truthfulness: a well-formed, correctly signed and registered file can still describe a malicious resource. Registration is not an endorsement, and readers must not present it as one.

Privacy: the content of a file is already public, because creating the file publishes it on a blockchain. The format provides no confidentiality and must not be used for personal or secret data. The fact that one party sent a given file to another may be sensitive, and so may a reader's query to a blockchain node about it. Transfers should use a confidential transport such as TLS.

JSON: object payloads are JSON, so the security considerations of RFC 8259 apply. The format narrows them by requiring the canonical serialization of RFC 8785, forbidding duplicate member names, limiting nesting to 8 levels, and refusing control, bidirectional and invisible characters in strings.

Container: the file holds lengths and absolute offsets that must be checked against the file size before use. Parsers that disagree about the same bytes could show a user something other than what was signed. To prevent this the format has one valid byte representation. Readers must reject a file with gaps, overlaps, trailing data, repeated or reordered object numbers, or an unknown critical object, and must not try to repair it. A file is at most 65,536 bytes.

Compression: the format does not use compression.

External references: nothing outside the file is needed to parse it. URLs may appear in metadata as data. Readers must not retrieve them without a user action.
```

### Interoperability Considerations

```
All integers are unsigned and big-endian. The header carries a major and a minor version. A reader must reject a major version it does not implement.

An earlier version of the format, v1.0, was a JSON text that used the same ".nota" file extension. Those documents are not instances of this media type. They can be told apart by the first octet, which is 0x89 for this type and "{" for a v1.0 document.

Software should identify the type by its magic number and not by the file extension alone.
```

### Published specification

```
Notareum Protocol v1.1, 01 -- .nota File Format:
https://github.com/notareum/protocol/blob/main/v1.1/01-nota-format.md

Content rules that readers also apply are in 10 -- Minting and the Conformance Gate:
https://github.com/notareum/protocol/blob/main/v1.1/10-conformance-gate.md
```

### Application Usage

```
The Notareum dApp (https://app.notareum.com) and the Notareum TypeScript SDK (@notareum/sdk) create and read these files. The type is intended for wallets, exchanges, custody platforms and block explorers that exchange verified blockchain addresses and other resources.
```

### Fragment Identifier Considerations

N/A

### Restrictions on Usage

N/A

### Provisional Registrations

No. This is a request for vendor-tree, personal-tree, or permanent standards-tree registration.

### Additional Information

| Field | Answer |
|---|---|
| Deprecated alias names for this type | N/A |
| Magic number(s) | `89 4E 4F 54 41 0D 0A 1A 0A` at offset 0 |
| File extension(s) | `.nota` |
| Macintosh File Type Code(s) | N/A |
| Object Identifier(s) or OID(s) | N/A |

### Intended Usage

COMMON

### Other Information & Comments

```
Apple Uniform Type Identifier: com.notareum.nota (conforms to public.data)
```

### Contact Person

| Field | Answer |
|---|---|
| Contact Name | Notareum Labs |
| Contact Email Address | research@notareum.com |
| Author/Change Controller | Notareum Labs |

## Why the legacy type is not registered

`application/vnd.notareum.nota+json` labels v1.0 JSON documents. It is not an alias of this type, because the bytes are a different format, so it does not belong in the "deprecated alias" field. v1.0 was deployed only to testnet and new files are not written in it, so there is nothing to gain from a permanent entry.
