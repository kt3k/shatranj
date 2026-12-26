// Prints install counts from the store reports.
//
//   deno task installs play   Google Play: the monthly installs CSVs that Play
//                             Console exports to Cloud Storage. Reads
//                             PLAY_ACCESS_TOKEN (devstorage.read_only),
//                             PLAY_REPORTS_BUCKET and PLAY_PACKAGE_NAME.
//   deno task installs ios    App Store: daily Sales and Trends summary
//                             reports. Reads ASC_KEY_ID, ASC_ISSUER_ID,
//                             ASC_KEY_P8, ASC_VENDOR_NUMBER and optionally
//                             ASC_SINCE (YYYY-MM-DD, default 14 days ago).

import { ascToken } from "./asc_token.ts";

function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
}

/** Parses CSV (quoted fields allowed) into rows. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((f) => f !== "")) rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f !== "")) rows.push(row);
  return rows;
}

/** Play Console exports its CSVs as UTF-16 (with BOM); older ones as UTF-8. */
function decode(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  }
  return new TextDecoder().decode(bytes).replace(/^\uFEFF/, "");
}

async function play() {
  const token = env("PLAY_ACCESS_TOKEN");
  const bucket = env("PLAY_REPORTS_BUCKET").replace(/^gs:\/\//, "")
    .replace(/\/.*$/, "");
  const pkg = env("PLAY_PACKAGE_NAME");
  const headers = { Authorization: `Bearer ${token}` };
  const api = "https://storage.googleapis.com/storage/v1/b/" +
    encodeURIComponent(bucket) + "/o";
  const prefix = `stats/installs/installs_${pkg}_`;

  const names: string[] = [];
  let pageToken = "";
  do {
    const url = `${api}?prefix=${encodeURIComponent(prefix)}` +
      (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "");
    const res = await fetch(url, { headers });
    if (!res.ok) {
      throw new Error(
        `Listing gs://${bucket}/${prefix}* → ${res.status}\n${await res
          .text()}\n` +
          (res.status === 403
            ? 'The service account needs "View app information and download bulk reports" in Play Console (it can take up to a day to apply).'
            : ""),
      );
    }
    const body = await res.json();
    for (const o of body.items ?? []) names.push(o.name);
    pageToken = body.nextPageToken ?? "";
  } while (pageToken);

  const files = names.filter((n) => n.endsWith("_overview.csv")).sort();
  console.log(`gs://${bucket}/${prefix}*: ${names.length} files`);
  if (!files.length) {
    console.log(
      "No installs overview report yet (Play exports it a few days after the first installs).",
    );
    return;
  }

  let latestTotal = "";
  const totals = new Map<string, number>();
  for (const name of files) {
    const res = await fetch(`${api}/${encodeURIComponent(name)}?alt=media`, {
      headers,
    });
    if (!res.ok) throw new Error(`GET ${name} → ${res.status}`);
    const rows = parseCsv(decode(new Uint8Array(await res.arrayBuffer())));
    const [head, ...data] = rows;
    const col = (label: string) => head.indexOf(label);
    const cDate = col("Date");
    const want = [
      "Daily Device Installs",
      "Daily Device Uninstalls",
      "Daily User Installs",
      "Daily User Uninstalls",
      "Active Device Installs",
      "Total User Installs",
    ].filter((l) => col(l) >= 0);
    console.log(`\n## ${name.split("/").pop()}`);
    console.log(["Date", ...want].join("\t"));
    for (const r of data) {
      console.log([r[cDate], ...want.map((l) => r[col(l)])].join("\t"));
      for (const l of want) {
        if (l.startsWith("Daily")) {
          totals.set(l, (totals.get(l) ?? 0) + Number(r[col(l)] || 0));
        }
      }
      if (col("Total User Installs") >= 0) {
        latestTotal = `${r[cDate]}: ${r[col("Total User Installs")]}`;
      }
    }
  }
  console.log("\n## Summary");
  for (const [k, v] of totals) console.log(`${k} (sum): ${v}`);
  if (latestTotal) console.log(`Total User Installs as of ${latestTotal}`);
}

/** Apple product type identifiers that count as a first download. */
const FIRST_DOWNLOAD = new Set(["1", "1F", "1T", "F1"]);

async function ios() {
  const vendor = env("ASC_VENDOR_NUMBER");
  const jwt = await ascToken();
  const since = Deno.env.get("ASC_SINCE") ||
    new Date(Date.now() - 14 * 86400e3).toISOString().slice(0, 10);
  const day = new Date(`${since}T00:00:00Z`);
  const yesterday = new Date(Date.now() - 86400e3);
  const byCountry = new Map<string, number>();
  let total = 0;
  console.log("Date\tFirst downloads\tUpdates\tRe-downloads");
  for (; day <= yesterday; day.setUTCDate(day.getUTCDate() + 1)) {
    const date = day.toISOString().slice(0, 10);
    const q = new URLSearchParams({
      "filter[frequency]": "DAILY",
      "filter[reportType]": "SALES",
      "filter[reportSubType]": "SUMMARY",
      "filter[vendorNumber]": vendor,
      "filter[reportDate]": date,
    });
    const res = await fetch(
      `https://api.appstoreconnect.apple.com/v1/salesReports?${q}`,
      { headers: { Authorization: `Bearer ${jwt}` } },
    );
    if (res.status === 404) {
      // No sales that day, or the report is not ready yet.
      await res.body?.cancel();
      console.log(`${date}\t0\t0\t0\t(no report)`);
      continue;
    }
    if (!res.ok) {
      throw new Error(
        `salesReports ${date} → ${res.status}\n${await res.text()}`,
      );
    }
    const tsv = await new Response(
      res.body!.pipeThrough(new DecompressionStream("gzip")),
    ).text();
    const [head, ...lines] = tsv.trim().split("\n").map((l) => l.split("\t"));
    const c = (label: string) => head.indexOf(label);
    let first = 0, updates = 0, re = 0;
    for (const r of lines) {
      const type = r[c("Product Type Identifier")];
      const units = Number(r[c("Units")] || 0);
      if (FIRST_DOWNLOAD.has(type)) {
        first += units;
        const cc = r[c("Country Code")];
        byCountry.set(cc, (byCountry.get(cc) ?? 0) + units);
      } else if (type.startsWith("7")) updates += units;
      else if (type.startsWith("3")) re += units;
    }
    total += first;
    console.log(`${date}\t${first}\t${updates}\t${re}`);
  }
  console.log(`\nFirst downloads since ${since}: ${total}`);
  const countries = [...byCountry].sort((a, b) => b[1] - a[1]);
  if (countries.length) {
    console.log(
      `By country: ${countries.map(([k, v]) => `${k} ${v}`).join(", ")}`,
    );
  }
}

const cmd = Deno.args[0];
if (cmd === "play") await play();
else if (cmd === "ios") await ios();
else {
  console.error("usage: deno task installs <play|ios>");
  Deno.exit(2);
}
