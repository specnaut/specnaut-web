// The landing as published, shared by every test that runs one of its scripts:
// its sections and its theme toggle are partials, so the raw index.html has
// neither.

import { buildValues } from "../scripts/build_values.ts";
import { copyLandingSite } from "../scripts/landing.ts";
import { captureSink } from "./_capture_sink.ts";

/** The landing's index.html as the build writes it, from invented build values. */
export async function assembledLanding(): Promise<string> {
  const sink = captureSink();
  await copyLandingSite("docs/site", "out", buildValues("9.8.7", "https://app.example.test"), sink);
  return sink.texts.get("out/index.html") ?? "";
}
