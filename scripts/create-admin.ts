import bcrypt from "bcryptjs";
import { pool } from "../src/config/db";
import { encryptNationalId, hashNationalId } from "../src/lib/crypto";

async function main() {
  const [regNumber, fullName, email, phone, nationalId, password] =
    process.argv.slice(2);

  if (!regNumber || !fullName || !email || !phone || !nationalId || !password) {
    console.error(
      'Usage: npm run create-admin -- <REG> "<Full Name>" <email> <phone> <nationalId> <password>',
    );
    process.exit(1);
  }

  const [rows] = await pool.query<any[]>(
    "SELECT id FROM students WHERE reg_number = ?",
    [regNumber.toUpperCase()],
  );
  if (rows.length > 0) {
    console.log(`Account ${regNumber} already exists. Skipping.`);
    await pool.end();
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await pool.query(
    `INSERT INTO students
       (national_id_enc, national_id_hash, reg_number, full_name, phone, email,
        password_hash, role, status, approved_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'admin', 'approved', UTC_TIMESTAMP())`,
    [
      encryptNationalId(nationalId),
      hashNationalId(nationalId),
      regNumber.toUpperCase(),
      fullName,
      phone,
      email.toLowerCase(),
      passwordHash,
    ],
  );

  console.log(`Admin ${regNumber.toUpperCase()} created.`);
  await pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
