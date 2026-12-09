// The built pages, from invented build values: the generated ones and the landing. The test task
// has no write permission, so the build writes into captures the tests read.

import { buildDocs } from "../scripts/build-docs.ts";
import { captureSink } from "./_capture_sink.ts";

/** Every built HTML page, keyed by its path under the output. */
export async function builtPages(): Promise<Record<string, string>> {
  let files: Record<string, string> = {};
  const sink = captureSink();
  await buildDocs({
    outDir: "out",
    version: "9.8.7",
    appUrl: "https://app.example.test",
    fetchReleases: () => Promise.resolve(null),
    write: (_dir, generated) => Promise.resolve(void (files = generated)),
    siteSink: sink,
  });
  const html = Object.entries(files).filter(([path]) => path.endsWith(".html"));
  return Object.fromEntries([...html, ["index.html", sink.texts.get("out/index.html") ?? ""]]);
}
