/**
 * Google Play Developer API: store listing and app bundle uploads.
 *
 *   deno task play listing [--commit]
 *       Store text (store/play-listing.json) and images
 *       (store-screenshots/Play-*, from `deno task screenshots android`)
 *       for every language in the JSON. Replaces the images that are there.
 *   deno task play bundle <file.aab> --track <internal|alpha|beta|production>
 *       [--status <draft|completed>] [--commit]
 *       Uploads the bundle and puts it on the track.
 *
 * Without --commit the edit is only validated by Google and then discarded,
 * so nothing changes in Play Console.
 *
 * Auth: PLAY_ACCESS_TOKEN, an OAuth access token with the androidpublisher
 * scope. In GitHub Actions it comes from google-github-actions/auth through
 * Workload Identity Federation (see kt3kstudio/iac); locally,
 * `gcloud auth print-access-token --impersonate-service-account=<email>`.
 * PLAY_PACKAGE_NAME overrides the package name.
 */
import { parseArgs } from "@std/cli/parse-args";

const PACKAGE = Deno.env.get("PLAY_PACKAGE_NAME") ?? "io.github.kt3k.shatranj";
// PLAY_API_ROOT points the script at a stand-in server in tests.
const ROOT = Deno.env.get("PLAY_API_ROOT") ??
  "https://androidpublisher.googleapis.com";
const API = `${ROOT}/androidpublisher/v3/applications/${PACKAGE}`;
const UPLOAD = `${ROOT}/upload/androidpublisher/v3/applications/${PACKAGE}`;
const SHOTS = "store-screenshots";

/** Screenshot file language → Play listing language. */
const LANGS: Record<string, string> = { en: "en-US", ja: "ja-JP" };

type Listing = {
  title: string;
  shortDescription: string;
  fullDescription: string;
};

const args = parseArgs(Deno.args, {
  string: ["track", "status"],
  boolean: ["commit"],
  default: { status: "draft" },
});
const [command, file] = args._.map(String);

const token = Deno.env.get("PLAY_ACCESS_TOKEN");
if (!token) fail("PLAY_ACCESS_TOKEN is not set");

function fail(message: string): never {
  console.error(message);
  Deno.exit(1);
}

async function call<T>(
  method: string,
  url: string,
  body?: BodyInit | object,
  contentType = "application/json",
): Promise<T> {
  const raw = body instanceof Uint8Array || typeof body === "string";
  // 5xx (UNAVAILABLE and the like) is retried with backoff, as Google asks.
  for (let attempt = 0;; attempt++) {
    const res = await fetch(url, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body ? { "content-type": contentType } : {}),
      },
      body: body === undefined
        ? undefined
        : raw
        ? body as BodyInit
        : JSON.stringify(body),
    });
    const text = await res.text();
    if (res.ok) return (text ? JSON.parse(text) : {}) as T;
    const where = `${method} ${url.replace(API, "").replace(UPLOAD, "")}`;
    if (res.status >= 500 && attempt < RETRIES.length) {
      console.warn(`${where}: ${res.status}, retrying in ${RETRIES[attempt]}s`);
      await new Promise((r) => setTimeout(r, RETRIES[attempt] * 1000));
      continue;
    }
    throw new Error(`${where}: ${res.status} ${text}`);
  }
}

/** Seconds to wait before each retry of a 5xx response. */
const RETRIES = Deno.env.get("PLAY_API_ROOT") ? [0, 0] : [5, 20, 60];

/** Runs `work` in a new edit, then commits it or (dry run) validates and
 *  discards it. */
async function inEdit(work: (edit: string) => Promise<void>) {
  const { id } = await call<{ id: string }>("POST", `${API}/edits`, {});
  try {
    await work(id);
    if (args.commit) {
      await call("POST", `${API}/edits/${id}:commit`);
      console.log("Committed.");
    } else {
      await call("POST", `${API}/edits/${id}:validate`);
      console.log(
        "Validated (dry run, nothing changed). Pass --commit to apply.",
      );
    }
  } finally {
    if (!args.commit) {
      await call("DELETE", `${API}/edits/${id}`).catch(() => {});
    }
  }
}

async function pngs(dir: string, match: (name: string) => boolean) {
  const out: string[] = [];
  for await (const e of Deno.readDir(dir)) {
    if (e.isFile && e.name.endsWith(".png") && match(e.name)) {
      out.push(`${dir}/${e.name}`);
    }
  }
  return out.sort();
}

/** Replaces the images of one type in one language. */
async function replaceImages(
  edit: string,
  language: string,
  type: string,
  files: string[],
) {
  if (!files.length) fail(`no images for ${language} ${type}`);
  const path = `/edits/${edit}/listings/${language}/${type}`;
  await call("DELETE", `${API}${path}`);
  for (const f of files) {
    await call(
      "POST",
      `${UPLOAD}${path}?uploadType=media`,
      await Deno.readFile(f),
      "image/png",
    );
  }
  console.log(`  ${language} ${type}: ${files.length}`);
}

async function listing() {
  const all = JSON.parse(
    await Deno.readTextFile("store/play-listing.json"),
  ) as Record<string, Listing>;
  await inEdit(async (edit) => {
    for (const [short, language] of Object.entries(LANGS)) {
      const text = all[language];
      if (!text) fail(`store/play-listing.json has no ${language}`);
      await call("PUT", `${API}/edits/${edit}/listings/${language}`, {
        language,
        title: text.title,
        shortDescription: text.shortDescription,
        fullDescription: text.fullDescription,
      });
      console.log(`${language}: text`);
      const of = (dir: string) =>
        pngs(`${SHOTS}/${dir}`, (n) => n.includes(`_${short}_`));
      const tablet = await of("Play-tablet");
      await replaceImages(
        edit,
        language,
        "phoneScreenshots",
        await of("Play-phone"),
      );
      await replaceImages(edit, language, "sevenInchScreenshots", tablet);
      await replaceImages(edit, language, "tenInchScreenshots", tablet);
      await replaceImages(edit, language, "featureGraphic", [
        `${SHOTS}/Play-graphics/feature-graphic_${short}.png`,
      ]);
      await replaceImages(edit, language, "icon", [
        `${SHOTS}/Play-graphics/icon-512.png`,
      ]);
    }
  });
}

async function bundle() {
  if (!file) fail("usage: deno task play bundle <file.aab> --track <track>");
  const track = args.track;
  if (!track) fail("--track is required");
  if (!["draft", "completed"].includes(args.status)) {
    fail("--status is draft or completed");
  }
  await inEdit(async (edit) => {
    const { versionCode } = await call<{ versionCode: number }>(
      "POST",
      `${UPLOAD}/edits/${edit}/bundles?uploadType=media`,
      await Deno.readFile(file),
      "application/octet-stream",
    );
    console.log(`Uploaded ${file}: versionCode ${versionCode}`);
    await call("PUT", `${API}/edits/${edit}/tracks/${track}`, {
      track,
      releases: [{ versionCodes: [String(versionCode)], status: args.status }],
    });
    console.log(`Track ${track}: ${args.status}`);
  });
}

if (command === "listing") await listing();
else if (command === "bundle") await bundle();
else fail("usage: deno task play <listing|bundle> … (see scripts/play.ts)");
