# Internet-Draft: `application/nota`

**Status: posted to the IETF on 2026-12-16 as revision 00.** The public copy is [draft-notareum-nota-format](https://datatracker.ietf.org/doc/draft-notareum-nota-format/) on the IETF datatracker. It expires on 2027-06-19 unless a new revision replaces it. An Internet-Draft is its author's work in progress: posting one does not mean that the IETF has reviewed or endorsed it.

[`draft-notareum-nota-format-00.xml`](draft-notareum-nota-format-00.xml) is the posted text, in RFCXML v3. It specifies the `.nota` container, content layer, and reader rules in one document, and asks IANA to register `application/nota`.

`application/nota` is not registered. Until it is, files are labelled `application/vnd.notareum.nota` ([01, Media Type](../01-nota-format.md#media-type)), and nothing should use the shorter name. The vendor registration is a separate request, described in [`media-type/iana-registration.md`](../media-type/iana-registration.md).

## Why a draft is needed

A name without the `vnd.` prefix belongs to the standards tree. There are two realistic routes to it, and both need a complete public specification:

| Route | Decided by | Needs |
|---|---|---|
| An RFC ([RFC 6838, section 3.1](https://www.rfc-editor.org/rfc/rfc6838#section-3.1)) | The IESG | Review and agreement in the IETF |
| A "community format" ([draft-ietf-mediaman-6838bis, section 4.1.1.1](https://datatracker.ietf.org/doc/draft-ietf-mediaman-6838bis/)) | IANA's designated experts | Several interoperable implementations, broad adoption, and a specification that is not tied to one implementation |

The second route does not exist yet. On 2026-12-30 the document that creates it was still in working group last call.

## What posting it means

- **The text is public permanently.** An expired draft stays in the IETF's archive.
- **The IETF has rights in the text.** Submitting grants them to the IETF Trust ([BCP 78](https://www.rfc-editor.org/info/bcp78)) and obliges the authors to disclose patents they know of that cover it ([BCP 79](https://www.rfc-editor.org/info/bcp79)).
- **Change control would move.** The draft names the IETF as change controller for `application/nota`, which is the normal arrangement. If the type is registered, later changes to the registered format go through the IETF and not through NOTA governance.

Both routes start with a review of the registration on the media-types@ietf.org list, whose [archive](https://mailarchive.ietf.org/arch/browse/media-types/) is public.

## Posting a new revision

Post one when the specification changes in a way that affects the file or its readers, to answer review comments, or to keep the draft from expiring.

1. **Copy the XML to the next number**, for example `draft-notareum-nota-format-01.xml`, and leave revision 00 as it was posted. Change the number in `docName` and in `<seriesInfo>`.
2. **Set the date** in `<date>` to the day of submission.
3. **Check the author's email.** The datatracker sends its confirmation there, so it has to be a mailbox the author can read.
4. **Read the "Open Issues" section** at the end of the draft, and remove what has been settled.
5. **Upload the XML** at <https://datatracker.ietf.org/submit/>. The site renders it, reports problems, and confirms by email.

## Keeping it in step

The draft restates parts of [01](../01-nota-format.md), [02](../02-resource-registry.md), and [10](../10-conformance-gate.md). A change to any of them that affects the file or its readers belongs in the draft too. The base64 test vector is [`examples/address-registered.nota`](../examples/address-registered.nota), byte for byte.
