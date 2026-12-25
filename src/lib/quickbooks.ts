// The only way to QuickBooks: list vendors, accounts and one vendor's bills, and
// create a bill. No update, delete or vendor creation exists here.
import "server-only";
import { createHash } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import type { Account, billPayload, ExistingBill, Vendor } from "./bill";

// Sandbox only. There is deliberately no setting that points this at a real company.
const API = "https://sandbox-quickbooks.api.intuit.com/v3/company";
const TOKEN_URL = "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer";
// Intuit replaces the refresh token about daily. Git-ignored.
const TOKEN_FILE = ".qbo-token.json";

/** QuickBooks did not create anything. Any other error means we do not know. */
export class QuickBooksRefused extends Error {}

function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new QuickBooksRefused(`${name} is not set.`);
  return value;
}

const fingerprint = (value: string) => createHash("sha256").update(value).digest("hex");

async function refreshAccess(): Promise<{ token: string; expiresAt: number }> {
  const seed = setting("QBO_REFRESH_TOKEN");
  const saved = await readFile(TOKEN_FILE, "utf8")
    .then((text) => JSON.parse(text) as { seed: string; refreshToken: string })
    .catch(() => null);
  // A new token in .env.local wins over the saved one.
  const refreshToken = saved?.seed === fingerprint(seed) ? saved.refreshToken : seed;

  const basic = Buffer.from(`${setting("QBO_CLIENT_ID")}:${setting("QBO_CLIENT_SECRET")}`).toString("base64");
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, Accept: "application/json" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken }),
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  // Only the status is reported: the body of a token response must never be logged.
  if (!response.ok) throw new QuickBooksRefused(`QuickBooks sign-in failed (${response.status}).`);
  const body: { access_token: string; refresh_token: string; expires_in: number } = await response.json();

  await writeFile(`${TOKEN_FILE}.tmp`, JSON.stringify({ seed: fingerprint(seed), refreshToken: body.refresh_token }), {
    mode: 0o600,
  });
  await rename(`${TOKEN_FILE}.tmp`, TOKEN_FILE);
  return { token: body.access_token, expiresAt: Date.now() + (body.expires_in - 300) * 1000 };
}

// One refresh at a time: two at once would each try to spend the same token.
let access: Promise<{ token: string; expiresAt: number }> | null = null;

async function accessToken(): Promise<string> {
  const current = access && (await access.catch(() => null));
  if (current && current.expiresAt > Date.now()) return current.token;
  access = refreshAccess();
  return (await access).token;
}

async function call<T>(path: string, params: Record<string, string>, body?: unknown): Promise<T> {
  const realm = setting("QBO_REALM_ID");
  if (!/^\d+$/.test(realm)) throw new QuickBooksRefused("QBO_REALM_ID is not a number.");
  const token = await accessToken();

  const response = await fetch(`${API}/${realm}/${path}?${new URLSearchParams({ minorversion: "75", ...params })}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 500);
    console.error("[quickbooks]", response.status, detail);
    const message = `QuickBooks answered ${response.status}.`;
    // These three mean the request was turned away. Anything else is unknown.
    if ([400, 401, 403].includes(response.status)) throw new QuickBooksRefused(message);
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}

// Queries are fixed text. Nothing read from an invoice goes into one.
async function query<T>(entity: "Vendor" | "Account" | "Bill", where: string): Promise<T[]> {
  const result = await call<{ QueryResponse: Partial<Record<string, T[]>> }>("query", {
    query: `select * from ${entity} where ${where} MAXRESULTS 1000`,
  });
  return result.QueryResponse[entity] ?? [];
}

export const listVendors = () => query<Vendor>("Vendor", "Active = true");
export const listAccounts = () => query<Account>("Account", "Active = true");

export function listBills(vendorId: string) {
  if (!/^\d+$/.test(vendorId)) throw new QuickBooksRefused("Bad vendor id.");
  return query<ExistingBill>("Bill", `VendorRef = '${vendorId}'`);
}

/** Only act.ts calls this. The same requestId asks QuickBooks not to create twice. */
export async function createBill(bill: ReturnType<typeof billPayload>, requestId: string): Promise<ExistingBill> {
  const result = await call<{ Bill: ExistingBill }>("bill", { requestid: requestId }, bill);
  return result.Bill;
}
