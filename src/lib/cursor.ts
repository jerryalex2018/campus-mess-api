export type Cursor = { t: string; id: number };

export function encodeCursor(c: Cursor): string {
  return Buffer.from(JSON.stringify(c), "utf8").toString("base64url");
}

export function decodeCursor(raw: string): Cursor | null {
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    if (typeof parsed?.t === "string" && Number.isInteger(parsed?.id))
      return parsed;
    return null;
  } catch {
    return null;
  }
}
