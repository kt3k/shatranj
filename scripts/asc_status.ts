// Prints the App Store review status of the app from the App Store Connect
// API: app store versions, review submissions, app infos and the age rating
// declaration. Reads ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_P8 (the contents
// of the .p8 key). Contact details (review notes, phone, email) are never
// printed, because the workflow log is public.
//
//   deno task asc-status [bundle-id]

const API = "https://api.appstoreconnect.apple.com";
const bundleId = Deno.args[0] ?? "io.github.kt3k.shatranj";

function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
}

function b64url(data: Uint8Array | string): string {
  const bytes = typeof data === "string"
    ? new TextEncoder().encode(data)
    : data;
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function token(): Promise<string> {
  const pem = env("ASC_KEY_P8").replace(/-----[^-]+-----/g, "").replace(
    /\s+/g,
    "",
  );
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    "pkcs8",
    der,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(
    JSON.stringify({ alg: "ES256", kid: env("ASC_KEY_ID"), typ: "JWT" }),
  );
  const body = b64url(JSON.stringify({
    iss: env("ASC_ISSUER_ID"),
    iat: now,
    exp: now + 600,
    aud: "appstoreconnect-v1",
  }));
  const sig = new Uint8Array(
    await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      new TextEncoder().encode(`${head}.${body}`),
    ),
  );
  return `${head}.${body}.${b64url(sig)}`;
}

const jwt = await token();

// deno-lint-ignore no-explicit-any
type Res = { data: any; included?: any[] };

async function get(path: string): Promise<Res> {
  const res = await fetch(API + path, {
    headers: { Authorization: `Bearer ${jwt}` },
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`GET ${path} → ${res.status}\n${text}`);
  }
  return JSON.parse(text);
}

async function tryGet(path: string): Promise<Res | null> {
  try {
    return await get(path);
  } catch (e) {
    console.log(`  (unavailable: ${(e as Error).message.split("\n")[0]})`);
    return null;
  }
}

function section(title: string) {
  console.log(`\n## ${title}`);
}

const apps = await get(
  `/v1/apps?filter[bundleId]=${encodeURIComponent(bundleId)}`,
);
const app = apps.data[0];
if (!app) throw new Error(`No app with bundle ID ${bundleId}`);
console.log(
  `App: ${app.attributes.name} (id ${app.id}, ${app.attributes.bundleId})`,
);

section("App Store versions");
const versions = await get(
  `/v1/apps/${app.id}/appStoreVersions?limit=10`,
);
for (const v of versions.data) {
  const a = v.attributes;
  console.log(
    `- ${a.platform} ${a.versionString}: appStoreState=${a.appStoreState}` +
      ` appVersionState=${a.appVersionState ?? "-"}` +
      ` releaseType=${a.releaseType ?? "-"} created=${a.createdDate}`,
  );
  const build = await tryGet(`/v1/appStoreVersions/${v.id}/build`);
  if (build?.data) {
    const b = build.data.attributes;
    console.log(
      `    build ${b.version}: processingState=${b.processingState}` +
        ` uploaded=${b.uploadedDate} expired=${b.expired}`,
    );
  } else if (build) {
    console.log("    build: (none attached)");
  }
}

section("Review submissions");
const subs = await get(
  `/v1/reviewSubmissions?filter[app]=${app.id}&include=items&limit=20`,
);
for (const s of subs.data) {
  const a = s.attributes;
  console.log(
    `- ${s.id}: state=${a.state} platform=${a.platform}` +
      ` submitted=${a.submittedDate ?? "-"}`,
  );
  const items = await tryGet(`/v1/reviewSubmissions/${s.id}/items`);
  for (const it of items?.data ?? []) {
    const rel = Object.entries(it.relationships ?? {})
      // deno-lint-ignore no-explicit-any
      .filter(([, r]: [string, any]) => r.data)
      // deno-lint-ignore no-explicit-any
      .map(([k, r]: [string, any]) => `${k}=${r.data.id}`).join(" ");
    console.log(`    item state=${it.attributes.state} ${rel}`);
  }
}

section("App infos");
const infos = await get(`/v1/apps/${app.id}/appInfos`);
for (const info of infos.data) {
  const a = info.attributes;
  console.log(
    `- ${info.id}: state=${a.state ?? a.appStoreState}` +
      ` ageRating=${a.appStoreAgeRating ?? "-"}`,
  );
  const decl = await tryGet(`/v1/appInfos/${info.id}/ageRatingDeclaration`);
  if (decl?.data) {
    const unanswered = Object.entries(decl.data.attributes)
      .filter(([, v]) => v === null).map(([k]) => k);
    console.log(
      `    age rating declaration: ${
        unanswered.length
          ? `UNANSWERED: ${unanswered.join(", ")}`
          : "all answered"
      }`,
    );
  }
}

section("Availability");
const avail = await tryGet(`/v1/apps/${app.id}/appAvailabilityV2`);
if (avail?.data) {
  console.log(
    `  availableInNewTerritories=${avail.data.attributes.availableInNewTerritories}`,
  );
  const on: string[] = [];
  const off: string[] = [];
  let next: string | null =
    `/v2/appAvailabilities/${avail.data.id}/territoryAvailabilities?include=territory&limit=200`;
  while (next) {
    const page: Res & { links?: { next?: string } } = await get(next);
    for (const t of page.data) {
      const code = t.relationships?.territory?.data?.id ?? "?";
      (t.attributes.available ? on : off).push(
        `${code}${
          t.attributes.contentStatuses?.length
            ? `(${t.attributes.contentStatuses.join("/")})`
            : ""
        }`,
      );
    }
    next = page.links?.next ? page.links.next.replace(API, "") : null;
  }
  console.log(
    `  available in ${on.length}; CHN ${
      on.some((c) => c.startsWith("CHN")) ? "AVAILABLE" : "not available"
    }`,
  );
  console.log(`  not available: ${off.join(" ") || "-"}`);
  const counts = new Map<string, number>();
  for (const c of on) {
    const st = c.match(/\((.*)\)/)?.[1] ?? "-";
    counts.set(st, (counts.get(st) ?? 0) + 1);
  }
  if (counts.size) {
    console.log(
      `  content statuses: ${
        [...counts].map(([k, n]) => `${k} ×${n}`).join(", ")
      }`,
    );
  }
}

section("Agreements, App Privacy, App Review messages");
console.log(
  "  Not exposed by the App Store Connect API; check them in the web UI.",
);
