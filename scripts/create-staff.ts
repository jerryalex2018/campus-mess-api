import bcrypt from "bcryptjs";
import { pool } from "../src/config/db";
import { encryptNationalId, hashNationalId } from "../src/lib/crypto";

async function main() {
  const [regNumber, fullName, email, phone, nationalId, password] =
    process.argv.slice(2);

  if (!regNumber || !fullName || !email || !phone || !nationalId || !password) {
    console.error(
      'Usage: npm run create-staff -- <REG> "<Full Name>" <email> <phone> <nationalId> <password>',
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
  const [res] = await pool.query<any>(
    `INSERT INTO students
       (national_id_enc, national_id_hash, reg_number, full_name, phone, email,
        password_hash, role, status, approved_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'staff', 'approved', UTC_TIMESTAMP())`,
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

  // Staff have no wallet; the balance applies only to students.
  console.log(`Staff ${regNumber.toUpperCase()} created (id ${res.insertId}).`);
  await pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
