#!/usr/bin/env node
/**
 * Non-normative reference generator for the v1.1 .nota container examples.
 *
 * Builds the two example files in this directory byte-for-byte, then re-reads
 * each one from the trailer backwards (the way a conforming reader does) to
 * prove the layout is self-consistent.
 *
 * Requires ethers v6. From this directory:
 *   NODE_PATH=../../../core/node_modules node generate-example.mjs
 * or `npm i ethers` next to this file.
 *
 * The signing key is Hardhat's well-known test account #0. It is public.
 * The registry address, transaction hash and block numbers are placeholders:
 * no mint transaction was sent to produce these files.
 */
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { Wallet, TypedDataEncoder, keccak256, solidityPacked, toUtf8Bytes } = require("ethers");

const here = dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------
const MAGIC = Uint8Array.from([0x89, 0x4e, 0x4f, 0x54, 0x41, 0x0d, 0x0a, 0x1a, 0x0a]);
const EOF_MARK = toUtf8Bytes("NOTAEOF\n");
const HEADER_LEN = 16;
const TRAILER_LEN = 64;

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const u32 = (n) => Uint8Array.from([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
const rd32 = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const ascii = (s) => Uint8Array.from([...s].map((ch) => ch.charCodeAt(0)));
const hexToBytes = (h) => Uint8Array.from(h.slice(2).match(/.{2}/g).map((x) => parseInt(x, 16)));
const toHex = (b) => "0x" + [...b].map((x) => x.toString(16).padStart(2, "0")).join("");

function concat(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** RFC 8785 (JCS) for the value shapes used here: objects, arrays, strings, safe integers, booleans. */
function jcs(v) {
  if (Array.isArray(v)) return "[" + v.map(jcs).join(",") + "]";
  if (v !== null && typeof v === "object") {
    return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + jcs(v[k])).join(",") + "}";
  }
  return JSON.stringify(v);
}

// ---------------------------------------------------------------------------
// Container writer
// ---------------------------------------------------------------------------
function header(major, minor) {
  const head = concat([MAGIC, Uint8Array.from([major, minor, 0])]);
  return concat([head, u32(crc32(head))]);
}

function object(type, number, payload) {
  const body = concat([ascii(type), u32(number), u32(payload.length), payload]);
  return concat([body, u32(crc32(body))]);
}

/** Appends one revision: objects, then XREF, then the 64-byte trailer. */
function appendRevision(file, revision, prevTrailer, objects, xrefNumber) {
  const parts = [file];
  let offset = file.length;
  const entries = [];
  for (const o of objects) {
    const bytes = object(o.type, o.number, o.payload);
    entries.push(concat([ascii(o.type), u32(o.number), u32(offset), u32(o.payload.length)]));
    parts.push(bytes);
    offset += bytes.length;
  }
  const xrefOffset = offset;
  const xref = object("XREF", xrefNumber, concat([u32(entries.length), ...entries]));
  parts.push(xref);
  offset += xref.length;

  const body = concat(parts);
  const digest = hexToBytes(keccak256(body));
  const fixed = concat([
    ascii("TRLR"),
    u32(revision),
    u32(xrefOffset),
    u32(prevTrailer),
    u32(offset + TRAILER_LEN),
    digest,
  ]);
  return { file: concat([body, fixed, u32(crc32(fixed)), EOF_MARK]), trailerOffset: offset };
}

// ---------------------------------------------------------------------------
// Container reader (strict, from the end)
// ---------------------------------------------------------------------------
function read(file) {
  const fail = (m) => {
    throw new Error("invalid container: " + m);
  };
  for (let i = 0; i < MAGIC.length; i++) if (file[i] !== MAGIC[i]) fail("magic");
  if (rd32(file, 12) !== crc32(file.subarray(0, 12))) fail("header crc");

  const revisions = [];
  let end = file.length;
  for (;;) {
    const t = end - TRAILER_LEN;
    if (String.fromCharCode(...file.subarray(t, t + 4)) !== "TRLR") fail("trailer tag");
    if (toHex(file.subarray(t + 56, t + 64)) !== toHex(EOF_MARK)) fail("eof marker");
    if (rd32(file, t + 52) !== crc32(file.subarray(t, t + 52))) fail("trailer crc");
    if (rd32(file, t + 16) !== end) fail("trailer size");
    if (toHex(file.subarray(t + 20, t + 52)) !== keccak256(file.subarray(0, t))) fail("trailer digest");

    const revision = rd32(file, t + 4);
    const xrefOffset = rd32(file, t + 8);
    const prev = rd32(file, t + 12);
    const xrefLen = rd32(file, xrefOffset + 8);
    if (xrefOffset + 16 + xrefLen !== t) fail("xref must end at trailer");

    const count = rd32(file, xrefOffset + 12);
    const objects = [];
    for (let i = 0; i < count; i++) {
      const e = xrefOffset + 16 + i * 16;
      const type = String.fromCharCode(...file.subarray(e, e + 4));
      const number = rd32(file, e + 4);
      const off = rd32(file, e + 8);
      const len = rd32(file, e + 12);
      if (String.fromCharCode(...file.subarray(off, off + 4)) !== type) fail("xref type");
      if (rd32(file, off + 4) !== number || rd32(file, off + 8) !== len) fail("xref entry");
      if (rd32(file, off + 12 + len) !== crc32(file.subarray(off, off + 12 + len))) fail("object crc");
      objects.push({ type, number, offset: off, length: len, payload: file.subarray(off + 12, off + 12 + len) });
    }
    revisions.unshift({ revision, trailerOffset: t, xrefOffset, prev, objects });
    if (revision === 0) {
      if (prev !== 0 || objects[0].offset !== HEADER_LEN) fail("revision 0 bounds");
      break;
    }
    end = prev + TRAILER_LEN;
  }
  return revisions;
}

// ---------------------------------------------------------------------------
// Example content
// ---------------------------------------------------------------------------
const wallet = new Wallet("0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80");
const ZERO32 = "0x" + "00".repeat(32);

const registry = { chainId: 11155111, address: "0x0000000000000000000000000000000000001101" };
const domain = {
  name: "Notareum",
  version: "1.1",
  chainId: registry.chainId,
  verifyingContract: registry.address,
};
const types = {
  Nota: [
    { name: "version", type: "string" },
    { name: "type", type: "string" },
    { name: "chain", type: "Chain" },
    { name: "resource", type: "Resource" },
    { name: "issuer", type: "Issuer" },
    { name: "metadataHash", type: "bytes32" },
    { name: "supersedes", type: "bytes32" },
    { name: "issuedAt", type: "uint64" },
    { name: "expiresAt", type: "uint64" },
  ],
  Chain: [
    { name: "name", type: "string" },
    { name: "chainId", type: "uint256" },
    { name: "network", type: "string" },
  ],
  Resource: [
    { name: "identifier", type: "string" },
    { name: "name", type: "string" },
    { name: "alias", type: "string" },
    { name: "description", type: "string" },
  ],
  Issuer: [
    { name: "account", type: "address" },
    { name: "name", type: "string" },
    { name: "entityType", type: "string" },
  ],
};

const metadata = { tags: ["treasury"] };
const metaBytes = toUtf8Bytes(jcs(metadata));

const content = {
  version: "1.1",
  type: "address",
  chain: { name: "ethereum", chainId: 1, network: "mainnet" },
  resource: {
    identifier: wallet.address,
    name: "Example Treasury",
    alias: "example-treasury.nota",
    description: "Example receive address for the v1.1 container test vector",
  },
  issuer: { account: wallet.address, name: "Example Labs", entityType: "organization" },
  metadataHash: keccak256(metaBytes),
  supersedes: ZERO32,
  issuedAt: 1795564800,
  expiresAt: 0,
};

const notaId = TypedDataEncoder.hash(domain, types, content);
const signature = await wallet.signTypedData(domain, types, content);
const resourceId = keccak256(
  solidityPacked(["uint8", "uint256", "bytes"], [0, 1, toUtf8Bytes(content.resource.identifier)]),
);

const sign = { scheme: "eip712-secp256k1", signature, signer: wallet.address };
const receipt = {
  blockNumber: 7654321,
  controlProof: "self",
  logIndex: 4,
  mintedAt: 1795564812,
  notaId,
  registry,
  resourceId,
  ruleset: 1,
  transactionHash: "0x" + "ab".repeat(32),
};
const status = {
  approvals: 3,
  asOfBlock: 7660000,
  asOfTime: 1795650000,
  level: "basic",
  rejections: 0,
  requestId: 42,
  status: "verified",
  transactionHash: "0x" + "cd".repeat(32),
};

const json = (v) => toUtf8Bytes(jcs(v));

// Revision 0: the minted body.
const rev0 = appendRevision(
  header(1, 1),
  0,
  0,
  [
    { type: "CONT", number: 1, payload: json(content) },
    { type: "META", number: 2, payload: metaBytes },
    { type: "SIGN", number: 3, payload: json(sign) },
    { type: "RCPT", number: 4, payload: json(receipt) },
  ],
  5,
);

// Revision 1: an annex carrying a registry status snapshot.
const rev1 = appendRevision(rev0.file, 1, rev0.trailerOffset, [{ type: "STAT", number: 6, payload: json(status) }], 7);

writeFileSync(join(here, "address-registered.nota"), rev0.file);
writeFileSync(join(here, "address-verified.nota"), rev1.file);

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------
function report(name, file) {
  console.log(`\n${name}  (${file.length} bytes)  keccak256=${keccak256(file)}`);
  for (const r of read(file)) {
    for (const o of r.objects) {
      console.log(
        `  rev ${r.revision}  ${o.type} #${o.number}  offset ${String(o.offset).padStart(5)}  payload ${String(o.length).padStart(4)}`,
      );
    }
    console.log(`  rev ${r.revision}  XREF     offset ${String(r.xrefOffset).padStart(5)}`);
    console.log(`  rev ${r.revision}  TRLR     offset ${String(r.trailerOffset).padStart(5)}  prev ${r.prev}`);
  }
}

console.log("issuer      ", wallet.address);
console.log("notaId      ", notaId);
console.log("resourceId  ", resourceId);
console.log("metadataHash", content.metadataHash);
console.log("signature   ", signature);
console.log("typeHash    ", keccak256(toUtf8Bytes(TypedDataEncoder.from(types).encodeType("Nota"))));
console.log("encodeType  ", TypedDataEncoder.from(types).encodeType("Nota"));
console.log("header      ", toHex(rev0.file.subarray(0, HEADER_LEN)));
console.log("CONT payload", jcs(content));
report("address-registered.nota", rev0.file);
report("address-verified.nota", rev1.file);
