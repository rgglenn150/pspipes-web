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

const ACCOUNTS = {
  "owner@example.com": { _id: "aaaaaaaaaaaaaaaaaaaaaaaa", password: "owner-test-password" },
  "rider@example.com": { _id: "bbbbbbbbbbbbbbbbbbbbbbbb", password: "rider-test-password" },
};
for (const account of Object.values(ACCOUNTS)) account.hash = await bcrypt.hash(account.password, 4);
// Motoclub's own records aren't needed, only somebody to sign in as.
User.findOne = async ({ email }) => ACCOUNTS[email] && new User({ _id: ACCOUNTS[email]._id, email, username: "test", password: ACCOUNTS[email].hash });

const client = new MongoClient(uri);
let current = null, down = null, lost = false;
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
  const name = `shop_e2e_${randomBytes(6).toString("hex")}`;
  current = { name, ...createShop(uri, { name }) };
  down = null; lost = false;
  await current.shop.access.add(ACCOUNTS["owner@example.com"]._id, "Owner");
  res.json({ token: jwt.sign({ _id: ACCOUNTS["owner@example.com"]._id }, process.env.JWT_SECRET, { expiresIn: "1h" }) });
});
// down: requests starting with this get the error page of a server in between. lost: saves work, but their answer never arrives.
app.post("/test/trouble", (req, res) => { down = req.body.down ?? null; lost = req.body.lost ?? false; res.json({}); });
app.post("/test/remove-access", async (_req, res) => { await current.shop.access.remove(ACCOUNTS["owner@example.com"]._id); res.json({}); });
app.post("/test/clear", async (req, res) => { await client.db(current.name).collection(req.body.collection).deleteMany({}); res.json({}); });
app.post("/test/close", async (_req, res) => { await close(); res.json({}); });

app.use("/api/auth", authRoutes);
app.use("/api/3d-print-shop", (req, res, next) => {
  if (down !== null && req.path.startsWith(down)) return res.status(502).send("<h1>Bad gateway</h1>");
  if (lost && req.method !== "GET") res.end = () => { req.socket.destroy(); return res; };
  current.handler(req, res, next);
});
app.listen(Number(process.env.PORT), "127.0.0.1", () => console.log("ready"));
