const dns = require("dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const express = require("express");
const path = require("path");
const fs = require("fs");
const { MongoClient } = require("mongodb");

const envFile = path.join(__dirname, ".env");
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const app = express();
app.use(express.static(path.join(__dirname, "../Frontend")));
app.use(express.json());

let expenses;

const clean = v => String(v || "").trim();
const findGroup = name =>
  expenses.find({ groupName: name }, { projection: { _id: 0 } }).sort({ id: 1 }).toArray();

const handle = fn => (req, res) =>
  fn(req, res).catch(err => {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  });

function calculate(list) {
  const netPaise = {};
  for (const exp of list) {
    const base = Math.floor(exp.amountPaise / exp.members.length);
    let extra = exp.amountPaise % exp.members.length;
    netPaise[exp.paidBy] = (netPaise[exp.paidBy] || 0) + exp.amountPaise;
    for (const m of exp.members) {
      netPaise[m] = (netPaise[m] || 0) - base - (extra-- > 0 ? 1 : 0);
    }
  }

  const people = Object.entries(netPaise);
  const debtors = people.filter(([, b]) => b < 0).map(([person, b]) => ({ person, amount: -b }));
  const creditors = people.filter(([, b]) => b > 0).map(([person, b]) => ({ person, amount: b }));
  const settlements = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amount, creditors[j].amount);
    settlements.push({ from: debtors[i].person, to: creditors[j].person, amountPaise: pay });
    debtors[i].amount -= pay;
    creditors[j].amount -= pay;
    if (debtors[i].amount === 0) i++;
    if (creditors[j].amount === 0) j++;
  }
  return { netPaise, settlements };
}

app.post("/expenses", handle(async (req, res) => {
  const { groupName, paidBy, amount, note, members } = req.body;
  const group = clean(groupName);
  const payer = clean(paidBy);
  if (!group || !payer || typeof amount !== "number" || amount <= 0) {
    return res.status(400).json({ error: "Group, naam aur amount zaroori hai" });
  }

  const names = Array.isArray(members) ? members.map(clean).filter(Boolean) : [];
  const expense = {
    id: Date.now(),
    groupName: group,
    paidBy: payer,
    members: [...new Set([...names, payer])],
    amountPaise: Math.round(amount * 100),
    note: String(note || ""),
    createdAt: new Date().toISOString()
  };
  await expenses.insertOne({ ...expense });
  res.status(201).json(expense);
}));

app.get("/expenses", handle(async (req, res) => {
  res.json(await findGroup(clean(req.query.groupName)));
}));

app.get("/settlements", handle(async (req, res) => {
  res.json(calculate(await findGroup(clean(req.query.groupName))));
}));

app.delete("/expenses/:id", handle(async (req, res) => {
  await expenses.deleteOne({ id: Number(req.params.id) });
  res.json({ ok: true });
}));

async function start() {
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  expenses = client.db("apnahisaab").collection("expenses");

  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`Database connected, server on port ${PORT}`));
}

start().catch(err => {
  console.error("Database connect nahi hua:", err.message);
  process.exit(1);
});