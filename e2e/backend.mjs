/**
 * The shop's real backend with made-up accounts and records, for the browser tests.
 * Run in a checkout of motoclub-connect-backend, against a MongoDB on this computer. Each shop is a new temporary
 * database. The /test addresses exist only here.
 */
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const uri = process.env.SHOP_TEST_MONGO_URI ?? "";
if (!["127.0.0.1", "localhost"].includes(uri.split(/[/:?]+/)[1])) throw new Error("SHOP_TEST_MONGO_URI must be a MongoDB on this computer");
process.env.JWT_SECRET = randomBytes(24).toString("hex");
process.env.FACEBOOK_APP_ID ??= "test";
process.env.CLOUDINARY_CLOUD_NAME ??= "test";
const load = (file) => import(pathToFileURL(path.resolve(file)).href);
const need = createRequire(path.resolve("server.js"));
const express = need("express"), jwt = need("jsonwebtoken"), bcrypt = need("bcrypt"), { MongoClient } = need("mongodb");
const { default: authRoutes } = await load("routes/auth.js");
const { default: User } = await load("models/UserModel.js");
const { createShop } = await load("shop/app.js");
const { prepare } = await load("shop/records.js");

const ACCOUNTS = {
  "owner@example.com": { _id: "aaaaaaaaaaaaaaaaaaaaaaaa", password: "owner-test-password" },
  "rider@example.com": { _id: "bbbbbbbbbbbbbbbbbbbbbbbb", password: "rider-test-password" },
};
for (const account of Object.values(ACCOUNTS)) account.hash = await bcrypt.hash(account.password, 4);
// Motoclub's own records aren't needed, only somebody to sign in as.
User.findOne = async ({ email }) => ACCOUNTS[email] && new User({ _id: ACCOUNTS[email]._id, email, username: "test", password: ACCOUNTS[email].hash });

const client = new MongoClient(uri);
let current = null, down = null, lost = false, withoutKey = false;
async function close() {
  if (!current) return;
  await current.shop.close();
  await client.db(current.name).dropDatabase();
  current = null;
}

const app = express();
app.set("trust proxy", 1);
app.use(express.json());
app.use((req, _res, next) => { req.session = {}; next(); });
app.post("/test/new", async (_req, res) => {
  await close();
  delete process.env.SHOP_BACKUP_KEY; // before the shop opens, so it never starts daily copies
  const name = `shop_e2e_${randomBytes(6).toString("hex")}`;
  current = { name, ...createShop(uri, { name }) };
  down = null; lost = false; withoutKey = false;
  await current.shop.access.add(ACCOUNTS["owner@example.com"]._id, "Owner");
  res.json({ token: jwt.sign({ _id: ACCOUNTS["owner@example.com"]._id }, process.env.JWT_SECRET, { expiresIn: "1h" }) });
});
// down: requests starting with this get the error page of a server in between. lost: saves work, but their answer never arrives.
app.post("/test/trouble", (req, res) => { down = req.body.down ?? null; lost = req.body.lost ?? false; res.json({}); });
// The settings answer of a backend from before keys.
app.post("/test/without-key", (_req, res) => { withoutKey = true; res.json({}); });
app.post("/test/remove-access", async (_req, res) => { await current.shop.access.remove(ACCOUNTS["owner@example.com"]._id); res.json({}); });
// The daily copies of these days: { _id: "2027-01-05", madeAt: a time or null, problem: a text or null }
app.post("/test/copies", async (req, res) => {
  const rows = req.body.rows.map((row) => ({ ...row, madeAt: row.madeAt && new Date(row.madeAt) }));
  await client.db(current.name).collection("backups").deleteMany({});
  if (rows.length) await client.db(current.name).collection("backups").insertMany(rows);
  // Only looked at for the settings page. The program started without a key, so nothing is ever sent to Cloudinary.
  for (const name of ["SHOP_BACKUP_KEY", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]) if (req.body.on) process.env[name] = "x".repeat(32); else delete process.env[name];
  res.json({});
});
app.post("/test/prepare", async (_req, res) => { await prepare(client.db(current.name)); res.json({}); });
app.post("/test/clear", async (req, res) => { await client.db(current.name).collection(req.body.collection).deleteMany({}); res.json({}); });
app.post("/test/close", async (_req, res) => { await close(); res.json({}); });

app.use("/api/auth", authRoutes);
app.use("/api/3d-print-shop", (req, res, next) => {
  if (down !== null && req.path.startsWith(down)) return res.status(502).send("<h1>Bad gateway</h1>");
  if (lost && req.method !== "GET") res.end = () => { req.socket.destroy(); return res; };
  if (withoutKey) { const json = res.json; res.json = (body) => { delete body.data?.key; return json.call(res, body); }; }
  current.handler(req, res, next);
});
app.listen(Number(process.env.PORT), "127.0.0.1", () => console.log("ready"));
