# Internet-Draft: `application/nota`

**Status: draft text, not submitted to the IETF.**

[`draft-notareum-nota-format-00.xml`](draft-notareum-nota-format-00.xml) is an Internet-Draft in RFCXML v3. It specifies the `.nota` container, content layer, and reader rules in one document, and asks IANA to register `application/nota`.

`application/nota` is not registered. Until it is, files are labelled `application/vnd.notareum.nota` ([01, Media Type](../01-nota-format.md#media-type)), and nothing should use the shorter name. The vendor registration is a separate request, described in [`media-type/iana-registration.md`](../media-type/iana-registration.md).

## Why a draft is needed

A name without the `vnd.` prefix belongs to the standards tree. There are two realistic routes to it, and both need a complete public specification:

| Route | Decided by | Needs |
|---|---|---|
| An RFC ([RFC 6838, section 3.1](https://www.rfc-editor.org/rfc/rfc6838#section-3.1)) | The IESG | Review and agreement in the IETF |
| A "community format" ([draft-ietf-mediaman-6838bis, section 4.1.1.1](https://datatracker.ietf.org/doc/draft-ietf-mediaman-6838bis/)) | IANA's designated experts | Several interoperable implementations, broad adoption, and a specification that is not tied to one implementation |

The second route does not exist yet. On 2026-12-16 the document that creates it was in working group last call.

## Before submitting

1. **Check the author details.** The `<author>` element gives the name, initials, surname, and email that are published with the draft. The datatracker sends its confirmation to that email, so it has to be a mailbox the author can read.
2. **Accept the IETF's terms.** Submitting grants the IETF Trust rights in the text ([BCP 78](https://www.rfc-editor.org/info/bcp78)) and obliges the authors to disclose patents they know of that cover it ([BCP 79](https://www.rfc-editor.org/info/bcp79)).
3. **Accept the change of control.** The draft names the IETF as change controller for `application/nota`, which is the normal arrangement. Later changes to the registered format would go through the IETF and not through NOTA governance.
4. **Read the "Open Issues" section** at the end of the draft. Reviewers will raise the same points.
5. **Set the date** in `<date>` to the day of submission.

## Submitting

Upload the XML at <https://datatracker.ietf.org/submit/>. The site renders it, reports problems, and confirms by email. A submitted draft is public permanently, and it expires after six months unless a new revision replaces it.

Then write to media-types@ietf.org, name the draft, and ask for review of the registration. That notice is the usual first step for both routes.

## Keeping it in step

The draft restates parts of [01](../01-nota-format.md), [02](../02-resource-registry.md), and [10](../10-conformance-gate.md). A change to any of them that affects the file or its readers belongs in the draft too. The base64 test vector is [`examples/address-registered.nota`](../examples/address-registered.nota), byte for byte.
