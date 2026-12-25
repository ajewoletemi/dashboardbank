require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const session = require("express-session");
const PgSession = require("connect-pg-simple")(session);
const rateLimit = require("express-rate-limit");
const path = require("path");
const { pool, initDb, audit } = require("./db");
const { createCustomer, verifyLogin, ensureAdmin } = require("./auth");

const app = express();
const port = Number(process.env.PORT || 3000);
const production = process.env.NODE_ENV === "production";

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  throw new Error("SESSION_SECRET must be at least 32 characters.");
}
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: production ? [] : null
    }
  }
}));
app.use(express.json({ limit: "15kb" }));
app.use(express.urlencoded({ extended: false, limit: "15kb" }));
app.use(session({
  store: new PgSession({ pool, tableName: "user_sessions", createTableIfMissing: true }),
  name: "dashboard.sid",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: production,
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 4
  }
}));

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false });
const apiLimiter = rateLimit({ windowMs: 60 * 1000, limit: 90, standardHeaders: true, legacyHeaders: false });
app.use("/api", apiLimiter);

function requireAuth(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: "Please sign in." });
  next();
}
function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== "admin") return res.status(403).json({ error: "Administrator access required." });
  next();
}
function requireSameOrigin(req, res, next) {
  const origin = req.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== req.get("host")) return res.status(403).json({ error: "Request origin rejected." });
    } catch { return res.status(403).json({ error: "Request origin rejected." }); }
  }
  next();
}
app.use("/api", requireSameOrigin);

app.get("/api/status", (_req, res) => res.json({
  app: "Dashboard Bank",
  mode: "demo",
  banking: "disabled_pending_provider_approval",
  note: "No real accounts, deposits, cards, or transfers are enabled."
}));

app.post("/api/auth/register", authLimiter, async (req, res) => {
  try {
    const user = await createCustomer(req.body || {});
    req.session.user = { id: user.id, email: user.email, fullName: user.full_name, role: user.role };
    res.status(201).json({ user: req.session.user });
  } catch (error) {
    const duplicate = error.code === "23505";
    res.status(duplicate ? 409 : 400).json({ error: duplicate ? "An account with that email already exists." : error.message });
  }
});

app.post("/api/auth/login", authLimiter, async (req, res) => {
  const user = await verifyLogin(req.body?.email, req.body?.password);
  if (!user) return res.status(401).json({ error: "Email or password is incorrect." });
  req.session.regenerate(err => {
    if (err) return res.status(500).json({ error: "Unable to start a secure session." });
    req.session.user = user;
    res.json({ user });
  });
});

app.post("/api/auth/logout", requireAuth, (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("dashboard.sid", { httpOnly: true, sameSite: "lax", secure: production });
    res.json({ ok: true });
  });
});

app.get("/api/me", requireAuth, (req, res) => res.json({ user: req.session.user }));

app.get("/api/customer/summary", requireAuth, (req, res) => {
  res.json({
    mode: "demo",
    displayBalance: "$0.00",
    accounts: [],
    transactions: [],
    message: "No live deposit account is connected. This profile is not a bank account."
  });
});

app.get("/api/admin/overview", requireAdmin, async (_req, res) => {
  const [users, events] = await Promise.all([
    pool.query("SELECT id,email,full_name,role,status,created_at FROM users ORDER BY created_at DESC LIMIT 100"),
    pool.query("SELECT id,actor_user_id,event_type,detail,created_at FROM audit_events ORDER BY created_at DESC LIMIT 50")
  ]);
  res.json({ users: users.rows, events: events.rows });
});

app.post("/api/admin/users/:id/suspend", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ error: "Invalid user id." });
  if (String(req.session.user.id) === String(id)) return res.status(400).json({ error: "You cannot suspend your own admin account." });
  const result = await pool.query(
    "UPDATE users SET status='suspended' WHERE id=$1 AND role='customer' RETURNING id,email,status",
    [id]
  );
  if (!result.rowCount) return res.status(404).json({ error: "Customer not found." });
  await audit(req.session.user.id, "customer_suspended", `Customer record ${id} suspended by admin`);
  res.json({ user: result.rows[0] });
});

app.use(express.static(path.join(__dirname, "..", "public")));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "..", "public", "index.html")));

(async () => {
  await initDb();
  await ensureAdmin();
  app.listen(port, "0.0.0.0", () => console.log(`Dashboard Bank running on ${port} (${production ? "production" : "development"} mode)`));
})().catch(error => {
  console.error("Startup failed:", error.message);
  process.exit(1);
});
