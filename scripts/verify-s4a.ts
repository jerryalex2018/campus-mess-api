import { pool } from "../src/config/db";
import { cloudinaryStorage } from "../src/integrations/storage/cloudinary";

const BASE = "http://localhost:4000/api";
// A valid 1x1 PNG.
const PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

const checks: Record<string, boolean> = {};

function pngBlob(): Blob {
  return new Blob([Buffer.from(PNG_BASE64, "base64")], { type: "image/png" });
}

async function getJson(path: string, cookie?: string) {
  const res = await fetch(`${BASE}${path}`, {
    headers: cookie ? { Cookie: cookie } : {},
  });
  return {
    status: res.status,
    data: (await res.json().catch(() => null)) as any,
  };
}

async function postJson(path: string, body: unknown, cookie?: string) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(body),
  });
  const setCookie = res.headers
    .getSetCookie()
    .find((c) => c.startsWith("session="));
  return {
    status: res.status,
    data: (await res.json().catch(() => null)) as any,
    cookie: setCookie ? setCookie.split(";")[0] : undefined,
  };
}

async function uploadImage(dishId: number, file: Blob | null, cookie?: string) {
  const form = new FormData();
  if (file) form.append("image", file, "dish.png");

  const res = await fetch(`${BASE}/admin/dishes/${dishId}/image`, {
    method: "POST",
    headers: cookie ? { Cookie: cookie } : {},
    body: form,
  });
  return {
    status: res.status,
    data: (await res.json().catch(() => null)) as any,
  };
}

async function imageColumns(dishId: number) {
  const [[row]] = await pool.query<any[]>(
    "SELECT image_url, image_key FROM dishes WHERE id = ?",
    [dishId],
  );
  return row as { image_url: string | null; image_key: string | null };
}

async function main() {
  const login = await postJson("/auth/login", {
    regNumber: "ADMIN001",
    password: "AdminPass123",
  });
  const admin = login.cookie;
  checks.adminLogin = login.status === 200 && !!admin;

  const dishList = await getJson("/admin/menu-items/dishes", admin);
  const dish = dishList.data?.items?.find((d: any) => d.active);
  const dishId: number = dish?.id;
  checks.dishFound = typeof dishId === "number";

  // Remember the original values so cleanup can restore them.
  const original = await imageColumns(dishId);

  // Anonymous requests are refused before the file is read
  const anon = await uploadImage(dishId, pngBlob());
  checks.anonymousBlocked = anon.status === 401;

  // First upload
  const first = await uploadImage(dishId, pngBlob(), admin);
  checks.firstUploadOk =
    first.status === 200 && typeof first.data?.imageUrl === "string";
  checks.firstUrlIsCloudinary =
    typeof first.data?.imageUrl === "string" &&
    first.data.imageUrl.includes("res.cloudinary.com");

  const afterFirst = await imageColumns(dishId);
  checks.firstUrlStored = afterFirst.image_url === first.data?.imageUrl;
  checks.firstKeyStored =
    typeof afterFirst.image_key === "string" && afterFirst.image_key.length > 0;
  const firstKey = afterFirst.image_key;

  // Second upload replaces the first, and the key changes
  const second = await uploadImage(dishId, pngBlob(), admin);
  checks.replacementOk = second.status === 200;

  const afterSecond = await imageColumns(dishId);
  checks.replacementKeyChanged = afterSecond.image_key !== firstKey;
  checks.replacementUrlStored = afterSecond.image_url === second.data?.imageUrl;

  // Rejections
  const wrongType = new Blob(["not an image"], { type: "text/plain" });
  const badType = await uploadImage(dishId, wrongType, admin);
  checks.wrongTypeRejected =
    badType.status === 422 && badType.data?.error?.code === "UNSUPPORTED_IMAGE";

  const missing = await uploadImage(dishId, null, admin);
  checks.missingFileRejected =
    missing.status === 422 && missing.data?.error?.code === "IMAGE_REQUIRED";

  const tooLarge = new Blob([Buffer.alloc(6 * 1024 * 1024)], {
    type: "image/png",
  });
  const big = await uploadImage(dishId, tooLarge, admin);
  checks.tooLargeRejected =
    big.status === 422 && big.data?.error?.code === "IMAGE_TOO_LARGE";

  const unknown = await uploadImage(999999, pngBlob(), admin);
  checks.unknownDishNotFound = unknown.status === 404;

  // Cleanup: delete the test image and restore the dish's original values
  const finalKey = afterSecond.image_key;
  if (finalKey) {
    await cloudinaryStorage.destroy(finalKey).catch(() => undefined);
  }
  await pool.query(
    "UPDATE dishes SET image_url = ?, image_key = ? WHERE id = ?",
    [original.image_url, original.image_key, dishId],
  );

  console.table(checks);
  await pool.end();

  const passed = Object.values(checks).every(Boolean);
  console.log(passed ? "S4A PASSED" : "S4A FAILED");
  process.exit(passed ? 0 : 1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
