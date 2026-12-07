// Percent-encoding nested `levels` deep, shared by the decoding and the
// public-links tests: `nestedPercent(2, "2F")` is `%252F`, a slash after two
// rounds of decoding.

export const nestedPercent = (levels: number, hex: string): string =>
  `%${"25".repeat(levels - 1)}${hex}`;
