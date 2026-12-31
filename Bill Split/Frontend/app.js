const $ = id => document.getElementById(id);

const TEXT = {
  hinglish: {
    tagline: "Sabke liye, hisaab saaf rakho",
    groupName: "Secret group code (jaise team-x7k92)",
    members: "Kaun kaun shamil hai? (comma lagao)",
    paidBy: "Kisne pay kiya? 😊", amount: "Kitna kharch hua? (₹)",
    note: "Kis cheez pe? (ration, chai, rent...)",
    addBtn: "Hisaab mein jodo ➕", expTitle: "🧾 Kharcha",
    balTitle: "⚖️ Kiska kitna baaki", setTitle: "🤝 Kaun kisko dega",
    get: "ko milenge", give: "ko dene hain", clear: "ka hisaab barabar ✅",
    paid: "ne diye", for: "inke liye", del: "Hatao", total: "Total kharcha",
    empty: "Koi udhaar baaki nahi 🎉", confirm: "Ye kharcha hatana hai?",
    wrong: "List mein se naam likho", error: "Save nahi hua, dobara try karo"
  },
  hi: {
    tagline: "सबके लिए, हिसाब साफ़ रखें",
    groupName: "गुप्त ग्रुप कोड (जैसे team-x7k92)",
    members: "कौन-कौन शामिल है? (कॉमा लगाएँ)",
    paidBy: "किसने पैसे दिए? 😊", amount: "कितना खर्च हुआ? (₹)",
    note: "किस चीज़ पर? (राशन, चाय, किराया...)",
    addBtn: "हिसाब में जोड़ें ➕", expTitle: "🧾 खर्चे",
    balTitle: "⚖️ किसका कितना बाकी", setTitle: "🤝 कौन किसको देगा",
    get: "को मिलेंगे", give: "को देने हैं", clear: "का हिसाब बराबर ✅",
    paid: "ने दिए", for: "इनके लिए", del: "हटाएँ", total: "कुल खर्च",
    empty: "कोई उधार बाकी नहीं 🎉", confirm: "यह खर्च हटाना है?",
    wrong: "सूची में से नाम लिखें", error: "सेव नहीं हुआ, दोबारा कोशिश करें"
  },
  en: {
    tagline: "For everyone, keep it fair",
    groupName: "Secret group code (e.g. team-x7k92)",
    members: "Who's in? (separate with commas)",
    paidBy: "Who paid? 😊", amount: "How much? (₹)",
    note: "What for? (groceries, tea, rent...)",
    addBtn: "Add expense ➕", expTitle: "🧾 Expenses",
    balTitle: "⚖️ Balances", setTitle: "🤝 Who pays whom",
    get: "gets back", give: "owes", clear: "is settled ✅",
    paid: "paid", for: "for", del: "Delete", total: "Total spent",
    empty: "All settled 🎉", confirm: "Delete this expense?",
    wrong: "Enter a name from the list", error: "Could not save, try again"
  }
};

let lang = localStorage.getItem("lang") || "hinglish";
const t = key => TEXT[lang][key];
const money = paise => `₹${(paise / 100).toFixed(2)}`;

function safe(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function applyLanguage() {
  $("lang").value = lang;
  for (const id of ["tagline", "addBtn", "expTitle", "balTitle", "setTitle"]) {
    $(id).textContent = t(id);
  }
  for (const id of ["groupName", "members", "paidBy", "amount", "note"]) {
    $(id).placeholder = t(id);
  }
  loadAll();
}

async function loadAll() {
  const group = $("groupName").value.trim();
  let expenses = [], netPaise = {}, settlements = [];

  if (group) {
    const q = `groupName=${encodeURIComponent(group)}`;
    expenses = await (await fetch(`/expenses?${q}`)).json();
    ({ netPaise, settlements } = await (await fetch(`/settlements?${q}`)).json());
  }

  const total = expenses.reduce((sum, e) => sum + e.amountPaise, 0);
  $("total").textContent = `💰 ${t("total")}: ${money(total)}`;

   $("list").innerHTML = [...expenses].reverse().map(e => {
    const when = new Date(e.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
    return `<li>${safe(e.paidBy)} ${t("paid")} ${money(e.amountPaise)}, ${t("for")}: ${safe(e.members.join(", "))} (${safe(e.note)})
      <button type="button" class="delete" data-id="${e.id}">${t("del")}</button>
      <br><small>🕒 ${when}</small></li>`;
  }).join("");
  
  $("balances").innerHTML = Object.entries(netPaise).map(([name, bal]) => {
    const status = bal > 0 ? `${t("get")} ${money(bal)}` : bal < 0 ? `${t("give")} ${money(-bal)}` : t("clear");
    return `<li>${safe(name)} ${status}</li>`;
  }).join("");

  $("settlements").innerHTML = settlements.length
    ? settlements.map(s => `<li>${safe(s.from)} → ${safe(s.to)}: ${money(s.amountPaise)}</li>`).join("")
    : `<li>${t("empty")}</li>`;
}

$("expenseForm").addEventListener("submit", async e => {
  e.preventDefault();
  const members = $("members").value.split(",").map(m => m.trim()).filter(Boolean);
  const typed = $("paidBy").value.trim().toLowerCase();
  const paidBy = members.find(m => m.toLowerCase() === typed);
  if (!paidBy) return alert(t("wrong"));

  const res = await fetch("/expenses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      groupName: $("groupName").value.trim(),
      members,
      paidBy,
      amount: Number($("amount").value),
      note: $("note").value.trim()
    })
  });
  if (!res.ok) return alert(t("error"));

  $("paidBy").value = $("amount").value = $("note").value = "";
  loadAll();
});

$("list").addEventListener("click", async e => {
  if (!e.target.classList.contains("delete") || !confirm(t("confirm"))) return;
  await fetch(`/expenses/${e.target.dataset.id}`, { method: "DELETE" });
  loadAll();
});

$("lang").addEventListener("change", e => {
  lang = e.target.value;
  localStorage.setItem("lang", lang);
  applyLanguage();
});

$("groupName").addEventListener("change", loadAll);

// ---- Calculator ----
let calcValue = 0;

$("calcInput").addEventListener("input", () => {
  const text = $("calcInput").value;
  calcValue = 0;
  // sirf numbers aur + - * / ( ) allow
  if (/^[\d+\-*/().\s]+$/.test(text)) {
    try {
      const result = Function(`return (${text})`)();
      if (Number.isFinite(result)) calcValue = Math.round(result * 100) / 100;
    } catch {
      // adhoora calculation, jaise "120+"
    }
  }
  $("calcResult").textContent = `= ${calcValue}`;
});

$("useAmount").addEventListener("click", () => {
  if (calcValue > 0) $("amount").value = calcValue;
});

applyLanguage();