// What a browser, and the server behind a link, read out of text before they
// follow a URL. The public-links rule (scripts/public_links.ts) matches the
// decoded text, so a link cannot hide its repository behind an encoding.
//
// Decoding goes further than a browser in places: it repeats until the text
// stops changing, and reads compatibility forms as plain letters. That only
// adds links to check, and the rule also matches the text as written, so a
// decoding step that loses a link (joining two lines, say) loses nothing.

import { unescape } from "@std/html/entities";
import entityList from "@std/html/named-entity-list.json" with { type: "json" };

/**
 * How many rounds decoding runs at most. Each round peels one layer, and text
 * still encoded after the last one is left as it is: the public-links rule then
 * refuses a `%`, `&` or `\` it finds right after the organisation's name.
 */
export const MAX_DECODE_ROUNDS = 8;

/**
 * A numeric character reference. A browser reads one without its `;` too, and
 * every digit that follows, so `&#115pecnaut` is `specnaut`.
 */
const NUMERIC_REFERENCE = /&#(?:[xX]([\da-fA-F]+)|(\d+));?/g;

/** A code point a browser substitutes with U+FFFD: NUL, a surrogate, past the last plane. */
const codePoint = (n: number): string =>
  n === 0 || n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff) ? "�" : String.fromCodePoint(n);

/**
 * Every HTML character reference: numeric, and named from the full HTML list,
 * which also holds the legacy names a browser reads without their `;`.
 */
function references(text: string): string {
  const numeric = text.replace(
    NUMERIC_REFERENCE,
    (_, hex, dec) => codePoint(hex ? parseInt(hex, 16) : Number(dec)),
  );
  return unescape(numeric, { entityList });
}

/**
 * An HTML attribute value, quoted or not: where a page carries the URLs a
 * browser follows. The browser decodes its references, then removes every
 * tab, LF and CR from the URL. Outside an attribute a line break separates
 * words, so it is kept.
 */
const ATTRIBUTE_VALUE = /(=\s*)(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+))/g;

function urlWhitespace(text: string): string {
  return text.replace(ATTRIBUTE_VALUE, (_, equals, double, single, bare) => {
    const quote = double !== undefined ? '"' : single !== undefined ? "'" : "";
    const value = references(double ?? single ?? bare).replace(/[\t\n\r]/g, "");
    return `${equals}${quote}${value}${quote}`;
  });
}

/**
 * Escapes a script or JSON string spells a character with, then any backslash
 * left, which a browser reads as a slash in a web address.
 */
function escapes(text: string): string {
  return text
    .replace(
      /\\u\{([\da-fA-F]+)\}|\\u([\da-fA-F]{4})|\\x([\da-fA-F]{2})/g,
      (_, ...hex) => codePoint(parseInt(hex.slice(0, 3).find((part) => part !== undefined), 16)),
    )
    .replace(/\\\/?/g, "/");
}

/** One layer of percent-encoding, each run of bytes read as UTF-8. */
function percent(text: string): string {
  return text.replace(/(?:%[\da-fA-F]{2})+/g, (run) => {
    const bytes = run.slice(1).split("%").map((byte) => parseInt(byte, 16));
    return new TextDecoder().decode(new Uint8Array(bytes));
  });
}

/**
 * A dot segment: `/./`, or `/<segment>/../`, which a browser removes from a path before it follows
 * it, so `specnaut/specnaut-cli/../<repo>` names `<repo>`.
 */
const DOT_SEGMENT = /\/\.(?=\/)|\/(?!\.\.?\/)[^/\s"'<>\x60]+\/\.\.(?=\/)/g;

/**
 * Full stops a host may be written with: NFKC reads U+FF0E as one, not U+3002 or U+FF61, which a
 * browser's host parser also maps to a full stop.
 */
const IDEOGRAPHIC_STOP = /[\u3002\uFF0E\uFF61]/g;

/** `text` as a browser and a server read it, decoded until it stops changing or the rounds run out. */
export function decoded(text: string): string {
  let current = text.normalize("NFKC").replace(IDEOGRAPHIC_STOP, ".");
  for (let round = 0; round < MAX_DECODE_ROUNDS; round++) {
    const next = percent(escapes(references(urlWhitespace(current)))).replace(DOT_SEGMENT, "");
    if (next === current) break;
    current = next;
  }
  return current;
}

/** A tab a script string may hold as it is, or a tab, LF or CR it escapes. */
const BREAK = String.raw`(?:\t|\\[tnr])*`;

/**
 * `text` with every tab and escaped break removed inside `name` and around the slash after it, as
 * a browser removes them from a URL in a script string. A raw LF or CR is left: outside an
 * attribute value it ends a line, and joining lines would invent links.
 */
export function joinBroken(text: string, name: string): string {
  const broken = new RegExp([...name].join(BREAK) + BREAK + String.raw`\/+` + BREAK, "gi");
  return text.replace(broken, (match) => match.replace(/\t|\\[tnr]/g, ""));
}
