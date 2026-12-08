/**
 * The site's one theme source is `design/mockups/tw.js`, the file the approved mockups load
 * after Tailwind's Play CDN. It is a browser script that assigns `tailwind.config`, so it is
 * evaluated here against a stand-in `tailwind` object rather than copied: the build, the
 * contrast test and the mockups then read the same tokens, and none can drift from another.
 */

/** The parts of a Tailwind v3 config this repository reads. */
export interface TailwindConfig {
  theme: { extend: { colors: Record<string, string | Record<string, string>> } };
  plugins: unknown[];
}

export const THEME_FILE = new URL("../design/mockups/tw.js", import.meta.url);

/** `file` (tw.js) evaluated: the config object it assigns to `tailwind.config`. */
export async function loadTheme(file = THEME_FILE): Promise<TailwindConfig> {
  const source = await Deno.readTextFile(file);
  const shim: { config?: TailwindConfig } = {};
  new Function("tailwind", source)(shim);
  if (!shim.config) throw new Error(`${file.pathname}: assigned no tailwind.config`);
  return shim.config;
}

/** Every colour token as `name` → `#rrggbb`: `space-900`, `ink`, `ink-muted`, `peach`… */
export function colorTokens(config: TailwindConfig): Record<string, string> {
  const tokens: Record<string, string> = {};
  for (const [name, value] of Object.entries(config.theme.extend.colors)) {
    if (typeof value === "string") {
      tokens[name] = value;
      continue;
    }
    for (const [shade, hex] of Object.entries(value)) {
      tokens[shade === "DEFAULT" ? name : `${name}-${shade}`] = hex;
    }
  }
  return tokens;
}
