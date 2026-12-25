const bcrypt = require("bcryptjs");
const { pool, audit } = require("./db");

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

async function createCustomer({ email, password, fullName }) {
  const normalized = normalizeEmail(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new Error("Enter a valid email address.");
  if (String(password || "").length < 12) throw new Error("Use a password with at least 12 characters.");
  const name = String(fullName || "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 80) throw new Error("Enter a name between 2 and 80 characters.");
  const hash = await bcrypt.hash(password, 12);
  const result = await pool.query(
    "INSERT INTO users(email,password_hash,full_name) VALUES($1,$2,$3) RETURNING id,email,full_name,role,status,created_at",
    [normalized, hash, name]
  );
  await audit(result.rows[0].id, "customer_registered", "Demo customer registration");
  return result.rows[0];
}

async function verifyLogin(email, password) {
  const result = await pool.query("SELECT * FROM users WHERE email=$1", [normalizeEmail(email)]);
  const user = result.rows[0];
  if (!user || user.status !== "active") return null;
  const ok = await bcrypt.compare(String(password || ""), user.password_hash);
  if (!ok) return null;
  await audit(user.id, "login", "Successful login");
  return { id: user.id, email: user.email, fullName: user.full_name, role: user.role, status: user.status };
}

async function ensureAdmin() {
  const email = normalizeEmail(process.env.ADMIN_EMAIL);
  const password = process.env.ADMIN_PASSWORD || "";
  if (!email || !password) {
    console.warn("ADMIN_EMAIL/ADMIN_PASSWORD not set; no admin account provisioned.");
    return;
  }
  if (password.length < 16) throw new Error("ADMIN_PASSWORD must be at least 16 characters.");
  const found = await pool.query("SELECT id FROM users WHERE email=$1", [email]);
  if (found.rowCount) return;
  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    "INSERT INTO users(email,password_hash,full_name,role) VALUES($1,$2,$3,'admin')",
    [email, hash, "Dashboard Bank Administrator"]
  );
  console.log("Initial admin account created. Change credentials through your secure deployment process.");
}

module.exports = { createCustomer, verifyLogin, ensureAdmin };
