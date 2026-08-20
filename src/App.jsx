import React, { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "./supabaseClient";

/* ============ Design tokens ============
   رنگ‌ها: سبز برگ تیره #1F3325 ، سبز مریم‌گلی #7C9070 ،
   رز خاکی #C9727C ، سفید-سبز کاغذی #F3F5EE ، کهربای تیره #A8791E
   فونت: Vazirmatn برای عنوان و متن
=========================================== */

const FONT_URL =
  "https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap";

const STATUSES = [
  { key: "registered", label: "ثبت سفارش", color: "#A8791E" },
  { key: "preparing", label: "آماده‌سازی", color: "#7C9070" },
  { key: "delivered", label: "تحویل", color: "#4A6B57" },
  { key: "settled", label: "پرداخت/تسویه", color: "#1F3325" },
];

const OCCASION_TYPES = ["تولد", "سالگرد", "سایر"];
const CUSTOMER_TYPES = [
  { key: "retail", label: "مشتری عادی" },
  { key: "consignment", label: "همکار امانی (شیرینی‌فروشی و مشابه)" },
];
const CONSIGNMENT_REMINDER_DAYS = 10;
const EXPENSE_SOURCES = ["نقدی", "کارت بانکی", "پول شخصی", "طلب از تأمین‌کننده", "سایر"];

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}
function fmtDate(d) {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString("fa-IR", { month: "long", day: "numeric" });
  } catch {
    return d;
  }
}
function daysUntilNextOccasion(dateStr) {
  if (!dateStr) return null;
  const [mm, dd] = dateStr.split("-").map(Number);
  const now = new Date();
  let target = new Date(now.getFullYear(), mm - 1, dd);
  if (target < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
    target = new Date(now.getFullYear() + 1, mm - 1, dd);
  }
  return Math.round((target - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}
function daysSince(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  const now = new Date();
  return Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
}

/* ============ Small UI atoms ============ */
function Tag({ children, tone = "sage" }) {
  const tones = {
    sage: { bg: "#E7ECE1", fg: "#3E5240" },
    rose: { bg: "#F5E2E4", fg: "#8A4650" },
    amber: { bg: "#F1E6CE", fg: "#7A5A17" },
    ink: { bg: "#E3E6DF", fg: "#1F3325" },
  };
  const t = tones[tone] || tones.sage;
  return (
    <span style={{ background: t.bg, color: t.fg, fontSize: 12, fontWeight: 600, padding: "3px 10px", borderRadius: 999, display: "inline-block", whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}
function IconButton({ onClick, title, children }) {
  return (
    <button onClick={onClick} title={title} style={{ border: "1px solid #D9DED2", background: "#fff", borderRadius: 8, width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#4A5A46", fontSize: 14 }}>
      {children}
    </button>
  );
}
function TextField({ label, value, onChange, placeholder, type = "text", required }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
      <span style={{ color: "#5B6B57", fontWeight: 600 }}>
        {label} {required && <span style={{ color: "#B25A63" }}>*</span>}
      </span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        style={{ border: "1px solid #D9DED2", borderRadius: 8, padding: "9px 12px", fontFamily: "inherit", fontSize: 14, background: "#FCFBF8", outline: "none" }}
      />
    </label>
  );
}

const primaryBtn = { background: "#1F3325", color: "#F3F5EE", border: "none", borderRadius: 8, padding: "7px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const ghostBtn = { background: "transparent", color: "#5B6B57", border: "1px solid #D9DED2", borderRadius: 8, padding: "7px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const numInput = { border: "1px solid #D9DED2", borderRadius: 8, padding: "6px 8px", width: 64, fontFamily: "inherit", fontSize: 13 };

/* ============ Order Ticket ============ */
function OrderTicket({ order, customer, onAdvance, onRevert, canSeeMoney }) {
  const statusIdx = STATUSES.findIndex((s) => s.key === order.status);
  const status = STATUSES[statusIdx];
  return (
    <div style={{ position: "relative", background: "#FFFDF9", border: "1px dashed #C7CDBD", borderRadius: 10, padding: "16px 16px 14px", marginBottom: 12, boxShadow: "0 1px 2px rgba(31,51,37,0.05)" }}>
      <div style={{ position: "absolute", top: -8, right: 18, width: 16, height: 16, borderRadius: "50%", background: "#F3F5EE", border: "1px dashed #C7CDBD" }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 12, color: "#8A9484", letterSpacing: 1 }}>#{order.code}</div>
          <div style={{ fontWeight: 700, fontSize: 15, color: "#1F3325", marginTop: 2 }}>{customer ? customer.name : "مشتری حذف‌شده"}</div>
        </div>
        <Tag tone={statusIdx === 3 ? "ink" : statusIdx === 0 ? "amber" : "sage"}>{status.label}</Tag>
      </div>
      <div style={{ fontSize: 13, color: "#4A5548", marginTop: 8, lineHeight: 1.7 }}>{order.items}</div>
      <div style={{ display: "flex", gap: 14, marginTop: 8, fontSize: 12, color: "#7A8574", flexWrap: "wrap" }}>
        <span>تاریخ تحویل: {fmtDate(order.deliveryDate)}</span>
        {canSeeMoney && <span>مبلغ: {Number(order.amount || 0).toLocaleString("fa-IR")} تومان</span>}
        {canSeeMoney && <span>پرداخت: {order.paid ? <Tag tone="sage">تسویه‌شده</Tag> : <Tag tone="rose">مانده دارد</Tag>}</span>}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        {statusIdx > 0 && <button onClick={() => onRevert(order)} style={ghostBtn}>◀ عقب</button>}
        {statusIdx < STATUSES.length - 1 && <button onClick={() => onAdvance(order)} style={primaryBtn}>{STATUSES[statusIdx + 1].label} ▶</button>}
      </div>
    </div>
  );
}

/* ============ Main App ============ */
export default function FlowerCRM() {
  const [session, setSession] = useState(undefined); // undefined = loading, null = logged out
  const [profile, setProfile] = useState(null);
  const [ready, setReady] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [consignments, setConsignments] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [tab, setTab] = useState("dashboard");
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [showConsignmentForm, setShowConsignmentForm] = useState(null);
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const link = document.createElement("link");
    link.href = FONT_URL;
    link.rel = "stylesheet";
    document.head.appendChild(link);
    const link2 = document.createElement("link");
    link2.href = "https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&display=swap";
    link2.rel = "stylesheet";
    document.head.appendChild(link2);
  }, []);

  // احراز هویت
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, sess) => setSession(sess));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    supabase
      .from("profiles")
      .select("*")
      .eq("id", session.user.id)
      .maybeSingle()
      .then(({ data }) => setProfile(data));
  }, [session]);

  // بارگذاری داده‌ها بعد از ورود
  useEffect(() => {
    if (!session || !profile) return;
    (async () => {
      const [c, o, k, ex] = await Promise.all([
        supabase.from("customers").select("*").order("created_at"),
        supabase.from("orders").select("*").order("created_at"),
        supabase.from("consignments").select("*").order("date"),
        supabase.from("expenses").select("*").order("date"),
      ]);
      setCustomers((c.data || []).map(fromDbCustomer));
      setOrders((o.data || []).map(fromDbOrder));
      setConsignments((k.data || []).map(fromDbConsignment));
      setExpenses((ex.data || []).map(fromDbExpense));
      setReady(true);
    })();
  }, [session, profile]);

  const isManager = profile?.role === "manager";

  const upcomingOccasions = useMemo(() => {
    const list = [];
    customers.forEach((c) => {
      (c.occasions || []).forEach((occ) => {
        const days = daysUntilNextOccasion(occ.date);
        if (days !== null && days <= 30) list.push({ customer: c, occ, days });
      });
    });
    return list.sort((a, b) => a.days - b.days);
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    if (!search.trim()) return customers;
    const q = search.trim();
    return customers.filter((c) => c.name.includes(q) || (c.phone || "").includes(q));
  }, [customers, search]);

  const consignmentPartners = useMemo(() => customers.filter((c) => c.type === "consignment"), [customers]);

  const stalePartners = useMemo(() => {
    return consignmentPartners
      .map((c) => {
        const own = consignments.filter((k) => k.customerId === c.id);
        const last = own.length ? own.reduce((a, b) => (a.date > b.date ? a : b)) : null;
        const days = last ? daysSince(last.date) : null;
        return { customer: c, lastDate: last?.date || null, days };
      })
      .filter((p) => p.days === null || p.days >= CONSIGNMENT_REMINDER_DAYS)
      .sort((a, b) => (b.days ?? 999) - (a.days ?? 999));
  }, [consignmentPartners, consignments]);

  /* ---- CRUD: مشتری‌ها ---- */
  async function addCustomer(data) {
    if (editingCustomer) {
      const { data: row } = await supabase.from("customers").update(toDbCustomer(data)).eq("id", editingCustomer.id).select().single();
      setCustomers(customers.map((c) => (c.id === editingCustomer.id ? fromDbCustomer(row) : c)));
    } else {
      const { data: row } = await supabase.from("customers").insert(toDbCustomer(data)).select().single();
      setCustomers([...customers, fromDbCustomer(row)]);
    }
    setShowCustomerForm(false);
    setEditingCustomer(null);
  }
  async function deleteCustomer(id) {
    if (!confirm("این مشتری حذف شود؟")) return;
    await supabase.from("customers").delete().eq("id", id);
    setCustomers(customers.filter((c) => c.id !== id));
  }

  /* ---- CRUD: سفارش‌ها ---- */
  async function addOrder(data) {
    const payload = { customer_id: data.customerId, code: Math.floor(1000 + Math.random() * 9000), items: data.items, delivery_date: data.deliveryDate, amount: data.amount, status: "registered", paid: false };
    const { data: row } = await supabase.from("orders").insert(payload).select().single();
    setOrders([...orders, fromDbOrder(row)]);
    setShowOrderForm(false);
  }
  async function advanceOrder(order) {
    const idx = STATUSES.findIndex((s) => s.key === order.status);
    const nextStatus = STATUSES[idx + 1];
    const patch = { status: nextStatus.key, paid: nextStatus.key === "settled" ? true : order.paid };
    await supabase.from("orders").update(patch).eq("id", order.id);
    setOrders(orders.map((o) => (o.id === order.id ? { ...o, ...patch } : o)));
  }
  async function revertOrder(order) {
    const idx = STATUSES.findIndex((s) => s.key === order.status);
    const prevStatus = STATUSES[idx - 1];
    await supabase.from("orders").update({ status: prevStatus.key }).eq("id", order.id);
    setOrders(orders.map((o) => (o.id === order.id ? { ...o, status: prevStatus.key } : o)));
  }

  /* ---- CRUD: امانی ---- */
  async function addConsignment(data) {
    const payload = { customer_id: data.customerId, item_label: data.itemLabel, qty: data.qty, unit_price: data.unitPrice, date: data.date, sold: 0, returned: 0, settled: false };
    const { data: row } = await supabase.from("consignments").insert(payload).select().single();
    setConsignments([...consignments, fromDbConsignment(row)]);
    setShowConsignmentForm(null);
  }
  async function updateConsignment(id, patch) {
    const dbPatch = {};
    if ("sold" in patch) dbPatch.sold = patch.sold;
    if ("returned" in patch) dbPatch.returned = patch.returned;
    if ("settled" in patch) dbPatch.settled = patch.settled;
    await supabase.from("consignments").update(dbPatch).eq("id", id);
    setConsignments(consignments.map((k) => (k.id === id ? { ...k, ...patch } : k)));
  }

  /* ---- CRUD: هزینه‌ها ---- */
  async function addExpense(data) {
    const { data: row } = await supabase.from("expenses").insert(data).select().single();
    setExpenses([...expenses, fromDbExpense(row)]);
    setShowExpenseForm(false);
  }
  async function toggleExpenseSettled(id) {
    const cur = expenses.find((e) => e.id === id);
    await supabase.from("expenses").update({ settled: !cur.settled }).eq("id", id);
    setExpenses(expenses.map((e) => (e.id === id ? { ...e, settled: !e.settled } : e)));
  }
  async function deleteExpense(id) {
    if (!confirm("این هزینه حذف شود؟")) return;
    await supabase.from("expenses").delete().eq("id", id);
    setExpenses(expenses.filter((e) => e.id !== id));
  }

  if (session === undefined) return <LoadingScreen />;
  if (!session) return <AuthGate />;
  if (!profile) return <ProfileSetup userId={session.user.id} onDone={setProfile} />;
  if (!ready) return <LoadingScreen />;

  return (
    <div dir="rtl" style={{ fontFamily: "'Vazirmatn', sans-serif", background: "#F3F5EE", minHeight: "100vh", color: "#1F3325", display: "flex" }}>
      <Sidebar tab={tab} setTab={setTab} profile={profile} onSignOut={() => supabase.auth.signOut()} />

      <main style={{ flex: 1, padding: "28px 32px", maxWidth: 1100 }}>
        {tab === "dashboard" && (
          <Dashboard customers={customers} orders={orders} upcomingOccasions={upcomingOccasions} stalePartners={stalePartners} isManager={isManager} />
        )}

        {tab === "customers" && (
          <>
            <SectionHeader title="مشتری‌ها" action={<button style={primaryBtn} onClick={() => { setEditingCustomer(null); setShowCustomerForm(true); }}>+ مشتری جدید</button>} />
            <input placeholder="جستجو بر اساس نام یا تلفن..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: "100%", border: "1px solid #D9DED2", borderRadius: 8, padding: "9px 12px", fontFamily: "inherit", fontSize: 14, marginBottom: 16, background: "#fff" }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px,1fr))", gap: 14 }}>
              {filteredCustomers.map((c) => (
                <CustomerCard key={c.id} customer={c} orders={orders.filter((o) => o.customerId === c.id)} onEdit={() => { setEditingCustomer(c); setShowCustomerForm(true); }} onDelete={() => deleteCustomer(c.id)} />
              ))}
              {filteredCustomers.length === 0 && <EmptyState text="هنوز مشتری‌ای ثبت نشده. اولین مشتری را اضافه کنید." />}
            </div>
          </>
        )}

        {tab === "orders" && (
          <>
            <SectionHeader title="سفارش‌ها" action={<button style={primaryBtn} onClick={() => setShowOrderForm(true)} disabled={customers.length === 0}>+ سفارش جدید</button>} />
            {customers.length === 0 ? (
              <EmptyState text="اول یک مشتری اضافه کنید تا بتوانید برایش سفارش ثبت کنید." />
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
                {STATUSES.map((s) => (
                  <div key={s.key}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: s.color, marginBottom: 10, paddingBottom: 8, borderBottom: `2px solid ${s.color}` }}>
                      {s.label} ({orders.filter((o) => o.status === s.key).length})
                    </div>
                    {orders.filter((o) => o.status === s.key).map((o) => (
                      <OrderTicket key={o.id} order={o} customer={customers.find((c) => c.id === o.customerId)} onAdvance={advanceOrder} onRevert={revertOrder} canSeeMoney={isManager} />
                    ))}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === "consignment" && (
          <>
            <SectionHeader title="همکاران امانی" />
            {consignmentPartners.length === 0 ? (
              <EmptyState text="هنوز مشتری‌ای با نوع «همکار امانی» ثبت نکردی. موقع ساخت یا ویرایش مشتری، نوعش رو «همکار امانی» بذار." />
            ) : (
              consignmentPartners.map((c) => (
                <ConsignmentLedger key={c.id} customer={c} entries={consignments.filter((k) => k.customerId === c.id)} isManager={isManager} onAdd={() => setShowConsignmentForm(c)} onUpdate={updateConsignment} />
              ))
            )}
          </>
        )}

        {tab === "reminders" && <RemindersView upcomingOccasions={upcomingOccasions} stalePartners={stalePartners} />}

        {tab === "finance" && isManager && (
          <FinanceView expenses={expenses} orders={orders} onAdd={() => setShowExpenseForm(true)} onToggleSettled={toggleExpenseSettled} onDelete={deleteExpense} />
        )}
      </main>

      {showCustomerForm && (
        <Modal onClose={() => { setShowCustomerForm(false); setEditingCustomer(null); }}>
          <CustomerForm initial={editingCustomer} onSubmit={addCustomer} />
        </Modal>
      )}
      {showOrderForm && (
        <Modal onClose={() => setShowOrderForm(false)}>
          <OrderForm customers={customers} onSubmit={addOrder} />
        </Modal>
      )}
      {showConsignmentForm && (
        <Modal onClose={() => setShowConsignmentForm(null)}>
          <ConsignmentForm customer={showConsignmentForm} onSubmit={(data) => addConsignment({ customerId: showConsignmentForm.id, ...data })} />
        </Modal>
      )}
      {showExpenseForm && (
        <Modal onClose={() => setShowExpenseForm(false)}>
          <ExpenseForm onSubmit={addExpense} />
        </Modal>
      )}
    </div>
  );
}

/* ============ DB <-> App mappers ============ */
function fromDbCustomer(r) {
  return { id: r.id, name: r.name, phone: r.phone, address: r.address, taste: r.taste, type: r.type, occasions: r.occasions || [] };
}
function toDbCustomer(c) {
  return { name: c.name, phone: c.phone, address: c.address, taste: c.taste, type: c.type, occasions: c.occasions || [] };
}
function fromDbOrder(r) {
  return { id: r.id, customerId: r.customer_id, code: r.code, items: r.items, deliveryDate: r.delivery_date, amount: r.amount, status: r.status, paid: r.paid };
}
function fromDbConsignment(r) {
  return { id: r.id, customerId: r.customer_id, itemLabel: r.item_label, qty: r.qty, unitPrice: r.unit_price, date: r.date, sold: r.sold, returned: r.returned, settled: r.settled };
}
function fromDbExpense(r) {
  return { id: r.id, item: r.item, amount: r.amount, source: r.source, date: r.date, settled: r.settled };
}

/* ============ Auth screens ============ */
function AuthGate() {
  const [mode, setMode] = useState("signin"); // signin | signup
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError("");
    setLoading(true);
    const fn = mode === "signin" ? supabase.auth.signInWithPassword : supabase.auth.signUp;
    const { error } = await fn({ email, password });
    setLoading(false);
    if (error) setError(error.message);
  }

  return (
    <div dir="rtl" style={{ fontFamily: "'Vazirmatn', sans-serif", minHeight: "100vh", background: "#1F3325", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ background: "#F3F5EE", borderRadius: 16, padding: 36, width: 360, boxShadow: "0 10px 40px rgba(0,0,0,0.3)" }}>
        <div style={{ fontSize: 12, letterSpacing: 2, color: "#7C9070", fontWeight: 700, marginBottom: 6 }}>دفتر گل‌فروشی</div>
        <h1 style={{ fontSize: 22, margin: "0 0 20px", color: "#1F3325" }}>{mode === "signin" ? "ورود به سی‌آر‌ام" : "ساخت حساب تیم"}</h1>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <TextField label="ایمیل" value={email} onChange={setEmail} placeholder="name@example.com" required />
          <TextField label="رمز عبور" type="password" value={password} onChange={setPassword} placeholder="حداقل ۶ کاراکتر" required />
          {error && <div style={{ color: "#8A4650", fontSize: 13 }}>{error}</div>}
          <button style={{ ...primaryBtn, padding: "11px 12px", fontSize: 14, marginTop: 6 }} onClick={submit} disabled={loading || !email || !password}>
            {loading ? "..." : mode === "signin" ? "ورود" : "ثبت‌نام"}
          </button>
          <button style={{ background: "transparent", border: "none", color: "#5B6B57", fontSize: 13, cursor: "pointer", fontFamily: "inherit" }} onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>
            {mode === "signin" ? "حساب نداری؟ ثبت‌نام کن" : "قبلاً حساب داری؟ وارد شو"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ProfileSetup({ userId, onDone }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("manager");
  const [loading, setLoading] = useState(false);

  async function save() {
    if (!name.trim()) return;
    setLoading(true);
    const { data } = await supabase.from("profiles").insert({ id: userId, name: name.trim(), role }).select().single();
    setLoading(false);
    onDone(data);
  }

  return (
    <div dir="rtl" style={{ fontFamily: "'Vazirmatn', sans-serif", minHeight: "100vh", background: "#1F3325", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ background: "#F3F5EE", borderRadius: 16, padding: 36, width: 360, boxShadow: "0 10px 40px rgba(0,0,0,0.3)" }}>
        <h1 style={{ fontSize: 20, margin: "0 0 20px", color: "#1F3325" }}>تکمیل مشخصات</h1>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <TextField label="نام شما" value={name} onChange={setName} placeholder="مثلاً سارا" required />
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "#5B6B57", fontWeight: 600 }}>نقش شما</span>
            <select value={role} onChange={(e) => setRole(e.target.value)} style={{ border: "1px solid #D9DED2", borderRadius: 8, padding: "9px 12px", fontFamily: "inherit", fontSize: 14, background: "#FCFBF8" }}>
              <option value="manager">مدیر (دسترسی کامل)</option>
              <option value="seller">فروشنده (بدون گزارش مالی)</option>
            </select>
          </label>
          <button style={{ ...primaryBtn, padding: "11px 12px", fontSize: 14, marginTop: 6 }} onClick={save} disabled={loading}>
            {loading ? "..." : "ذخیره و ورود"}
          </button>
        </div>
      </div>
    </div>
  );
}

function LoadingScreen() {
  return <div dir="rtl" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", fontFamily: "'Vazirmatn', sans-serif", color: "#5B6B57" }}>در حال بارگذاری...</div>;
}

/* ============ Layout ============ */
function Sidebar({ tab, setTab, profile, onSignOut }) {
  const items = [
    { key: "dashboard", label: "نمای کلی" },
    { key: "customers", label: "مشتری‌ها" },
    { key: "orders", label: "سفارش‌ها" },
    { key: "consignment", label: "همکاران امانی" },
    { key: "reminders", label: "یادآوری‌ها" },
    ...(profile.role === "manager" ? [{ key: "finance", label: "داشبورد مالی" }] : []),
  ];
  return (
    <aside style={{ width: 210, background: "#1F3325", color: "#F3F5EE", padding: "24px 18px", display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <div style={{ fontSize: 12, letterSpacing: 2, color: "#9CB097", fontWeight: 700, marginBottom: 2 }}>دفتر گل‌فروشی</div>
      <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 26 }}>سی‌آر‌ام</div>
      <nav style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
        {items.map((it) => (
          <button key={it.key} onClick={() => setTab(it.key)} style={{ textAlign: "right", background: tab === it.key ? "#3E5240" : "transparent", color: "#F3F5EE", border: "none", borderRadius: 8, padding: "10px 12px", fontSize: 14, fontFamily: "inherit", fontWeight: tab === it.key ? 700 : 500, cursor: "pointer" }}>
            {it.label}
          </button>
        ))}
      </nav>
      <div style={{ borderTop: "1px solid #3E5240", paddingTop: 14, fontSize: 12 }}>
        <div style={{ color: "#C9D4C4" }}>{profile.name}</div>
        <div style={{ color: "#8FA187", marginBottom: 8 }}>{profile.role === "manager" ? "مدیر" : "فروشنده"}</div>
        <button onClick={onSignOut} style={{ background: "transparent", border: "1px solid #3E5240", color: "#C9D4C4", borderRadius: 6, padding: "5px 10px", fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}>خروج</button>
      </div>
    </aside>
  );
}
function SectionHeader({ title, action }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
      <h2 style={{ fontSize: 20, margin: 0 }}>{title}</h2>
      {action}
    </div>
  );
}
function EmptyState({ text }) {
  return <div style={{ gridColumn: "1/-1", textAlign: "center", padding: "40px 20px", color: "#8A9484", border: "1px dashed #D9DED2", borderRadius: 12, background: "#fff" }}>{text}</div>;
}

/* ============ Dashboard ============ */
function Dashboard({ customers, orders, upcomingOccasions, stalePartners, isManager }) {
  const active = orders.filter((o) => o.status !== "settled").length;
  const settled = orders.filter((o) => o.status === "settled");
  const revenue = settled.reduce((sum, o) => sum + Number(o.amount || 0), 0);
  return (
    <>
      <SectionHeader title="نمای کلی" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px,1fr))", gap: 14, marginBottom: 24 }}>
        <StatCard label="تعداد مشتری‌ها" value={customers.length} />
        <StatCard label="سفارش‌های در جریان" value={active} />
        <StatCard label="سفارش‌های تسویه‌شده" value={settled.length} />
        {isManager && <StatCard label="درآمد تسویه‌شده" value={revenue.toLocaleString("fa-IR") + " تومان"} />}
      </div>
      {stalePartners.length > 0 && (
        <div style={{ background: "#fff", border: "1px solid #F0D6D2", borderRadius: 12, padding: 20, marginBottom: 20 }}>
          <div style={{ fontWeight: 700, marginBottom: 12, color: "#8A4650" }}>همکاران امانی بی‌خبر (بیش از {CONSIGNMENT_REMINDER_DAYS} روز از آخرین حواله)</div>
          {stalePartners.map((p, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: i < stalePartners.length - 1 ? "1px solid #F0F1EC" : "none", fontSize: 14 }}>
              <span>{p.customer.name} — {p.customer.phone}</span>
              <Tag tone="rose">{p.days === null ? "هیچ حواله‌ای ثبت نشده" : `${p.days} روز گذشته`}</Tag>
            </div>
          ))}
        </div>
      )}
      <div style={{ background: "#fff", border: "1px solid #E3E6DF", borderRadius: 12, padding: 20 }}>
        <div style={{ fontWeight: 700, marginBottom: 12 }}>مناسبت‌های نزدیک</div>
        {upcomingOccasions.length === 0 ? (
          <div style={{ color: "#8A9484", fontSize: 14 }}>مناسبت نزدیکی در ۳۰ روز آینده نیست.</div>
        ) : (
          upcomingOccasions.slice(0, 5).map((item, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: i < 4 ? "1px solid #F0F1EC" : "none", fontSize: 14 }}>
              <span>{item.customer.name} — {item.occ.type}</span>
              <Tag tone={item.days <= 3 ? "rose" : "amber"}>{item.days === 0 ? "امروز" : `${item.days} روز مانده`}</Tag>
            </div>
          ))
        )}
      </div>
    </>
  );
}
function StatCard({ label, value }) {
  return (
    <div style={{ background: "#fff", border: "1px solid #E3E6DF", borderRadius: 12, padding: "16px 18px" }}>
      <div style={{ fontSize: 12, color: "#8A9484", marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 800, color: "#1F3325" }}>{value}</div>
    </div>
  );
}

/* ============ Customers ============ */
function CustomerCard({ customer, orders, onEdit, onDelete }) {
  return (
    <div style={{ background: "#fff", border: "1px solid #E3E6DF", borderRadius: 12, padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>{customer.name}</div>
          <div style={{ fontSize: 13, color: "#7A8574" }}>{customer.phone}</div>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <IconButton title="ویرایش" onClick={onEdit}>✎</IconButton>
          <IconButton title="حذف" onClick={onDelete}>✕</IconButton>
        </div>
      </div>
      {customer.type === "consignment" && <div style={{ marginTop: 8 }}><Tag tone="amber">همکار امانی</Tag></div>}
      {customer.address && <div style={{ fontSize: 13, color: "#5B6B57", marginTop: 8 }}>{customer.address}</div>}
      {customer.taste && <div style={{ fontSize: 13, color: "#5B6B57", marginTop: 6 }}><span style={{ color: "#8A9484" }}>سلیقه گل: </span>{customer.taste}</div>}
      {(customer.occasions || []).length > 0 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
          {customer.occasions.map((o, i) => <Tag key={i} tone="rose">{o.type}: {o.date}</Tag>)}
        </div>
      )}
      <div style={{ marginTop: 10, fontSize: 12, color: "#8A9484" }}>{orders.length} سفارش ثبت‌شده</div>
    </div>
  );
}

function RemindersView({ upcomingOccasions, stalePartners }) {
  return (
    <>
      <SectionHeader title="یادآوری‌ها" />
      <div style={{ fontWeight: 700, marginBottom: 10, color: "#8A4650" }}>همکاران امانی بی‌خبر (بیش از {CONSIGNMENT_REMINDER_DAYS} روز)</div>
      <div style={{ background: "#fff", border: "1px solid #E3E6DF", borderRadius: 12, padding: 20, marginBottom: 24 }}>
        {stalePartners.length === 0 ? (
          <div style={{ color: "#8A9484", fontSize: 14 }}>همه همکاران امانی اخیراً حواله داشته‌اند.</div>
        ) : (
          stalePartners.map((p, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 0", borderBottom: i < stalePartners.length - 1 ? "1px solid #F0F1EC" : "none" }}>
              <div>
                <div style={{ fontWeight: 600 }}>{p.customer.name}</div>
                <div style={{ fontSize: 13, color: "#7A8574" }}>{p.customer.phone}</div>
              </div>
              <Tag tone="rose">{p.days === null ? "هیچ حواله‌ای ثبت نشده" : `${p.days} روز گذشته`}</Tag>
            </div>
          ))
        )}
      </div>
      <div style={{ fontWeight: 700, marginBottom: 10 }}>مناسبت‌های نزدیک</div>
      <div style={{ background: "#fff", border: "1px solid #E3E6DF", borderRadius: 12, padding: 20 }}>
        {upcomingOccasions.length === 0 ? (
          <EmptyState text="در ۳۰ روز آینده مناسبتی ثبت‌شده وجود ندارد." />
        ) : (
          upcomingOccasions.map((item, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 0", borderBottom: i < upcomingOccasions.length - 1 ? "1px solid #F0F1EC" : "none" }}>
              <div>
                <div style={{ fontWeight: 600 }}>{item.customer.name}</div>
                <div style={{ fontSize: 13, color: "#7A8574" }}>{item.customer.phone}</div>
              </div>
              <div style={{ textAlign: "left" }}>
                <div style={{ fontSize: 13, marginBottom: 4 }}>{item.occ.type}</div>
                <Tag tone={item.days <= 3 ? "rose" : "amber"}>{item.days === 0 ? "امروز" : `${item.days} روز مانده`}</Tag>
              </div>
            </div>
          ))
        )}
      </div>
    </>
  );
}

function Modal({ children, onClose }) {
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(31,51,37,0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 14, padding: 24, width: 420, maxHeight: "85vh", overflowY: "auto" }}>{children}</div>
    </div>
  );
}

function CustomerForm({ initial, onSubmit }) {
  const [name, setName] = useState(initial?.name || "");
  const [phone, setPhone] = useState(initial?.phone || "");
  const [address, setAddress] = useState(initial?.address || "");
  const [taste, setTaste] = useState(initial?.taste || "");
  const [type, setType] = useState(initial?.type || "retail");
  const [occasions, setOccasions] = useState(initial?.occasions || []);
  const [occType, setOccType] = useState(OCCASION_TYPES[0]);
  const [occDate, setOccDate] = useState("");

  function addOccasion() {
    if (!occDate) return;
    setOccasions([...occasions, { type: occType, date: occDate }]);
    setOccDate("");
  }
  function removeOccasion(i) {
    setOccasions(occasions.filter((_, idx) => idx !== i));
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <h3 style={{ margin: 0 }}>{initial ? "ویرایش مشتری" : "مشتری جدید"}</h3>
      <TextField label="نام" value={name} onChange={setName} placeholder="نام کامل مشتری" required />
      <TextField label="تلفن" value={phone} onChange={setPhone} placeholder="09xxxxxxxxx" />
      <TextField label="آدرس" value={address} onChange={setAddress} placeholder="آدرس تحویل" />
      <TextField label="سلیقه گل" value={taste} onChange={setTaste} placeholder="مثلاً رز سفید، لیسیانتوس" />
      <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
        <span style={{ color: "#5B6B57", fontWeight: 600 }}>نوع مشتری</span>
        <select value={type} onChange={(e) => setType(e.target.value)} style={{ border: "1px solid #D9DED2", borderRadius: 8, padding: "9px 12px", fontFamily: "inherit", fontSize: 14 }}>
          {CUSTOMER_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
        </select>
      </label>
      {type === "consignment" && (
        <div style={{ fontSize: 12, color: "#7A5A17", background: "#F1E6CE", borderRadius: 8, padding: "8px 10px" }}>
          برای همکاران امانی، ثبت حواله و پیگیری فروش/برگشتی از تب «همکاران امانی» انجام می‌شود.
        </div>
      )}
      <div style={{ fontSize: 13, fontWeight: 600, color: "#5B6B57" }}>مناسبت‌ها (برای یادآوری)</div>
      <div style={{ display: "flex", gap: 6 }}>
        <select value={occType} onChange={(e) => setOccType(e.target.value)} style={{ border: "1px solid #D9DED2", borderRadius: 8, padding: "8px", fontFamily: "inherit", fontSize: 13 }}>
          {OCCASION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <input type="text" placeholder="MM-DD مثلاً 07-23" value={occDate} onChange={(e) => setOccDate(e.target.value)} style={{ flex: 1, border: "1px solid #D9DED2", borderRadius: 8, padding: "8px", fontFamily: "inherit", fontSize: 13 }} />
        <button onClick={addOccasion} style={ghostBtn}>+ افزودن</button>
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {occasions.map((o, i) => (
          <span key={i} onClick={() => removeOccasion(i)} style={{ cursor: "pointer" }}><Tag tone="rose">{o.type}: {o.date} ✕</Tag></span>
        ))}
      </div>
      <button style={{ ...primaryBtn, padding: "11px 12px", fontSize: 14, marginTop: 8 }} onClick={() => name.trim() && onSubmit({ name: name.trim(), phone, address, taste, type, occasions })}>ذخیره</button>
    </div>
  );
}

function OrderForm({ customers, onSubmit }) {
  const [customerId, setCustomerId] = useState(customers[0]?.id || "");
  const [items, setItems] = useState("");
  const [deliveryDate, setDeliveryDate] = useState(todayISO());
  const [amount, setAmount] = useState("");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <h3 style={{ margin: 0 }}>سفارش جدید</h3>
      <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
        <span style={{ color: "#5B6B57", fontWeight: 600 }}>مشتری</span>
        <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} style={{ border: "1px solid #D9DED2", borderRadius: 8, padding: "9px 12px", fontFamily: "inherit", fontSize: 14 }}>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <TextField label="شرح سفارش" value={items} onChange={setItems} placeholder="مثلاً دسته‌گل مینی رز صورتی، ۱۲ شاخه" required />
      <TextField label="تاریخ تحویل" type="date" value={deliveryDate} onChange={setDeliveryDate} />
      <TextField label="مبلغ (تومان)" type="number" value={amount} onChange={setAmount} placeholder="مثلاً 850000" />
      <button style={{ ...primaryBtn, padding: "11px 12px", fontSize: 14, marginTop: 8 }} onClick={() => customerId && items.trim() && onSubmit({ customerId, items: items.trim(), deliveryDate, amount: Number(amount) || 0 })}>ثبت سفارش</button>
    </div>
  );
}

/* ============ Consignment ============ */
function ConsignmentLedger({ customer, entries, isManager, onAdd, onUpdate }) {
  const sorted = [...entries].sort((a, b) => (a.date < b.date ? 1 : -1));
  const totals = entries.reduce((acc, e) => {
    const remaining = e.qty - e.sold - e.returned;
    acc.qty += e.qty; acc.sold += e.sold; acc.returned += e.returned; acc.remaining += remaining;
    acc.owed += e.settled ? 0 : e.sold * e.unitPrice;
    return acc;
  }, { qty: 0, sold: 0, returned: 0, remaining: 0, owed: 0 });

  return (
    <div style={{ background: "#fff", border: "1px solid #E3E6DF", borderRadius: 12, padding: 18, marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>{customer.name}</div>
          <div style={{ fontSize: 13, color: "#7A8574" }}>{customer.phone}</div>
        </div>
        <button style={primaryBtn} onClick={onAdd}>+ حواله جدید</button>
      </div>
      <div style={{ display: "flex", gap: 18, flexWrap: "wrap", fontSize: 13, marginBottom: 12, color: "#4A5548" }}>
        <span>موجود دست او: <b>{totals.remaining}</b></span>
        <span>فروخته‌شده: <b>{totals.sold}</b></span>
        <span>برگشتی: <b>{totals.returned}</b></span>
        {isManager && <span>بدهی تسویه‌نشده: <b>{totals.owed.toLocaleString("fa-IR")} تومان</b></span>}
      </div>
      {sorted.length === 0 ? (
        <div style={{ color: "#8A9484", fontSize: 13 }}>هنوز حواله‌ای برای این همکار ثبت نشده.</div>
      ) : (
        sorted.map((e) => <ConsignmentEntry key={e.id} entry={e} isManager={isManager} onUpdate={onUpdate} />)
      )}
    </div>
  );
}

function ConsignmentEntry({ entry, isManager, onUpdate }) {
  const [sold, setSold] = useState(entry.sold);
  const [returned, setReturned] = useState(entry.returned);
  const remaining = entry.qty - sold - returned;
  const dirty = sold !== entry.sold || returned !== entry.returned;

  function save() {
    const s = Math.max(0, Math.min(Number(sold) || 0, entry.qty));
    const r = Math.max(0, Math.min(Number(returned) || 0, entry.qty - s));
    onUpdate(entry.id, { sold: s, returned: r });
  }

  return (
    <div style={{ borderTop: "1px solid #F0F1EC", paddingTop: 10, marginTop: 10, fontSize: 13 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, flexWrap: "wrap", gap: 6 }}>
        <span style={{ color: "#5B6B57" }}>تحویل {fmtDate(entry.date)} — {entry.qty} عدد ({entry.itemLabel || "دسته‌گل مینی"})</span>
        {isManager && <span style={{ color: "#8A9484" }}>قیمت واحد: {Number(entry.unitPrice).toLocaleString("fa-IR")} تومان</span>}
        <Tag tone={entry.settled ? "sage" : "amber"}>{entry.settled ? "تسویه‌شده" : "تسویه‌نشده"}</Tag>
      </div>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <span style={{ color: "#8A9484", fontSize: 11 }}>فروخته‌شده</span>
          <input type="number" min={0} max={entry.qty} value={sold} onChange={(e) => setSold(e.target.value)} style={numInput} />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <span style={{ color: "#8A9484", fontSize: 11 }}>برگشتی</span>
          <input type="number" min={0} max={entry.qty} value={returned} onChange={(e) => setReturned(e.target.value)} style={numInput} />
        </label>
        <span style={{ color: "#8A9484", fontSize: 12, paddingBottom: 8 }}>باقی‌مانده: {remaining}</span>
        {dirty && <button onClick={save} style={ghostBtn}>ذخیره</button>}
        {!entry.settled && isManager && <button onClick={() => onUpdate(entry.id, { settled: true })} style={{ ...primaryBtn, marginRight: "auto" }}>تسویه شد</button>}
      </div>
    </div>
  );
}

function ConsignmentForm({ customer, onSubmit }) {
  const [itemLabel, setItemLabel] = useState("دسته‌گل مینی");
  const [qty, setQty] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [date, setDate] = useState(todayISO());
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <h3 style={{ margin: 0 }}>حواله امانی جدید — {customer.name}</h3>
      <TextField label="نوع کالا" value={itemLabel} onChange={setItemLabel} placeholder="مثلاً دسته‌گل مینی رز" />
      <TextField label="تعداد تحویلی" type="number" value={qty} onChange={setQty} placeholder="مثلاً 20" required />
      <TextField label="قیمت واحد (تومان)" type="number" value={unitPrice} onChange={setUnitPrice} placeholder="مثلاً 90000" required />
      <TextField label="تاریخ تحویل" type="date" value={date} onChange={setDate} />
      <button style={{ ...primaryBtn, padding: "11px 12px", fontSize: 14, marginTop: 8 }} onClick={() => qty && unitPrice && onSubmit({ itemLabel, qty: Number(qty), unitPrice: Number(unitPrice), date })}>ثبت حواله</button>
    </div>
  );
}

/* ============ Finance ============ */
function FinanceView({ expenses, orders, onAdd, onToggleSettled, onDelete }) {
  const totalExpense = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const debt = expenses.filter((e) => !e.settled).reduce((s, e) => s + Number(e.amount || 0), 0);
  const settled = totalExpense - debt;
  const revenue = orders.filter((o) => o.status === "settled").reduce((s, o) => s + Number(o.amount || 0), 0);
  const bySource = EXPENSE_SOURCES.map((src) => ({ source: src, total: expenses.filter((e) => e.source === src).reduce((s, e) => s + Number(e.amount || 0), 0) })).filter((x) => x.total > 0);
  const sorted = [...expenses].sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <>
      <SectionHeader title="داشبورد مالی" action={<button style={primaryBtn} onClick={onAdd}>+ هزینه جدید</button>} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px,1fr))", gap: 14, marginBottom: 20 }}>
        <StatCard label="کل هزینه‌ها" value={totalExpense.toLocaleString("fa-IR") + " ت"} />
        <StatCard label="بدهی تسویه‌نشده" value={debt.toLocaleString("fa-IR") + " ت"} />
        <StatCard label="هزینه تسویه‌شده" value={settled.toLocaleString("fa-IR") + " ت"} />
        <StatCard label="درآمد از سفارش‌ها" value={revenue.toLocaleString("fa-IR") + " ت"} />
      </div>
      {bySource.length > 0 && (
        <div style={{ background: "#fff", border: "1px solid #E3E6DF", borderRadius: 12, padding: 20, marginBottom: 20 }}>
          <div style={{ fontWeight: 700, marginBottom: 12 }}>تفکیک بر اساس منبع هزینه</div>
          {bySource.map((x, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", fontSize: 14 }}>
              <span>{x.source}</span>
              <span>{x.total.toLocaleString("fa-IR")} تومان</span>
            </div>
          ))}
        </div>
      )}
      <div style={{ background: "#fff", border: "1px solid #E3E6DF", borderRadius: 12, padding: 20 }}>
        <div style={{ fontWeight: 700, marginBottom: 12 }}>ریز هزینه‌ها</div>
        {sorted.length === 0 ? (
          <EmptyState text="هنوز هزینه‌ای ثبت نشده." />
        ) : (
          sorted.map((e) => (
            <div key={e.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid #F0F1EC", fontSize: 13, gap: 10, flexWrap: "wrap" }}>
              <div>
                <div style={{ fontWeight: 600 }}>{e.item}</div>
                <div style={{ color: "#8A9484" }}>{fmtDate(e.date)} — منبع: {e.source}</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span>{Number(e.amount).toLocaleString("fa-IR")} تومان</span>
                <span onClick={() => onToggleSettled(e.id)} style={{ cursor: "pointer" }}><Tag tone={e.settled ? "sage" : "rose"}>{e.settled ? "تسویه‌شده" : "بدهکاریم"}</Tag></span>
                <IconButton title="حذف" onClick={() => onDelete(e.id)}>✕</IconButton>
              </div>
            </div>
          ))
        )}
      </div>
    </>
  );
}

function ExpenseForm({ onSubmit }) {
  const [item, setItem] = useState("");
  const [amount, setAmount] = useState("");
  const [source, setSource] = useState(EXPENSE_SOURCES[0]);
  const [date, setDate] = useState(todayISO());
  const [settled, setSettled] = useState(true);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <h3 style={{ margin: 0 }}>هزینه جدید</h3>
      <TextField label="چی خریدیم" value={item} onChange={setItem} placeholder="مثلاً رز هلندی، بسته‌بندی، تدارکات" required />
      <TextField label="مبلغ (تومان)" type="number" value={amount} onChange={setAmount} placeholder="مثلاً 1200000" required />
      <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
        <span style={{ color: "#5B6B57", fontWeight: 600 }}>منبع هزینه</span>
        <select value={source} onChange={(e) => setSource(e.target.value)} style={{ border: "1px solid #D9DED2", borderRadius: 8, padding: "9px 12px", fontFamily: "inherit", fontSize: 14 }}>
          {EXPENSE_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
      <TextField label="تاریخ خرید" type="date" value={date} onChange={setDate} />
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#5B6B57", fontWeight: 600 }}>
        <input type="checkbox" checked={settled} onChange={(e) => setSettled(e.target.checked)} />
        همین الان تسویه شد (وگرنه به‌عنوان بدهی ثبت می‌شود)
      </label>
      <button style={{ ...primaryBtn, padding: "11px 12px", fontSize: 14, marginTop: 8 }} onClick={() => item.trim() && amount && onSubmit({ item: item.trim(), amount: Number(amount), source, date, settled })}>ثبت هزینه</button>
    </div>
  );
}
