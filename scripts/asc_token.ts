// App Store Connect API token (ES256 JWT, valid for 10 minutes) from
// ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_P8 (the contents of the .p8 key).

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

export async function ascToken(): Promise<string> {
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
