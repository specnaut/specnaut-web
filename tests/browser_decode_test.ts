// What scripts/browser_decode.ts reads out of text before the public-links rule
// matches it: what a browser, and a server behind a link, would read.

import { assertEquals } from "jsr:@std/assert@^1";
import { decoded, joinBroken, MAX_DECODE_ROUNDS } from "../scripts/browser_decode.ts";
import { nestedPercent } from "./_encoding.ts";

Deno.test("every HTML character reference is decoded, named ones and letters too", () => {
  assertEquals(decoded("x&period;y&sol;z&bsol;"), "x.y/z/");
  assertEquals(decoded("&#115;&#x70;&#X65;&#99a"), "speca");
  // A legacy name is read without its ;, as a browser does; another name is not.
  assertEquals(decoded("&ltb&slash;"), "<b&slash;");
});

Deno.test("percent-decoding repeats until the text stops changing", () => {
  assertEquals(decoded("%25252F"), "/");
  assertEquals(decoded("%E2%9C%93 %zz"), "✓ %zz");
});

Deno.test("percent-decoding stops after a fixed number of rounds", () => {
  assertEquals(decoded(nestedPercent(MAX_DECODE_ROUNDS, "2F")), "/");
  assertEquals(decoded(nestedPercent(MAX_DECODE_ROUNDS + 1, "2F")), "%2F");
});

Deno.test("a tab, LF or CR is removed inside an attribute value, where a URL is read", () => {
  assertEquals(decoded('<a href="a\tb\nc\rd&Tab;e&#10;f">'), '<a href="abcdef">');
  assertEquals(decoded("<a href='a\tb'> <img src=a&#9;b>"), "<a href='ab'> <img src=ab>");
  assertEquals(decoded("a line\nanother\tline"), "a line\nanother\tline");
});

Deno.test("a dot segment is resolved, as a browser resolves a path", () => {
  assertEquals(decoded("x.example/a/b/../c/./d"), "x.example/a/c/d");
  assertEquals(decoded("x.example/a/b/%2e%2E/c"), "x.example/a/c");
  assertEquals(decoded("[notes](../../a/b)"), "[notes](../../a/b)");
});

Deno.test("compatibility forms read as their plain letters, and every full stop as one", () => {
  assertEquals(decoded("\uFF53\uFF50\uFF0F x\u3002y\uFF61z\uFF0Ew"), "sp/ x.y.z.w");
});

// A tab a script string holds, or a break it escapes, inside the name or around the slash after it.
Deno.test("a tab or an escaped break is removed inside a name and around its slash", () => {
  assertEquals(joinBroken("ab\tc\t/\td", "abc"), "abc/d");
  assertEquals(joinBroken("ab\\nc/\\rd", "abc"), "abc/d");
  // A raw line break is a line end outside an attribute, and no slash follows the name here.
  assertEquals(joinBroken("ab\nc/d abc\tdef", "abc"), "ab\nc/d abc\tdef");
});
