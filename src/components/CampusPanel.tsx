import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, CreditCard, Megaphone, Pin, Plus, Trash2 } from "lucide-react";
import { apiRequest } from "../api";
import type { FeeInvoice, Notice, Student, UserRole } from "../types";
import { Input, Modal } from "./PeoplePanel";

interface CampusProps {
  role: UserRole;
  onNotify: (msg: string) => void;
}

function formatINR(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function FeesPanel({ role, onNotify }: CampusProps) {
  const [fees, setFees] = useState<FeeInvoice[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showCreate, setShowCreate] = useState(false);
  const [payingInvoice, setPayingInvoice] = useState<FeeInvoice | null>(null);
  const [paymentMethod, setPaymentMethod] = useState("UPI / Instant Portal");

  const [form, setForm] = useState({
    student_id: "",
    title: "Library & Lab Security Fee",
    semester: "5",
    amount: "5000",
    due_date: "2026-12-28",
  });

  async function loadFees() {
    const q = statusFilter !== "ALL" ? `?status=${statusFilter}` : "";
    const rows = await apiRequest<FeeInvoice[]>(`/fees${q}`);
    setFees(rows);
  }

  useEffect(() => {
    loadFees();
    if (role === "admin") {
      apiRequest<Student[]>("/students").then((list) => {
        setStudents(list);
        if (list.length > 0 && !form.student_id) {
          setForm((prev) => ({ ...prev, student_id: String(list[0].id) }));
        }
      });
    }
  }, [statusFilter, role]);

  async function handleCreateInvoice(e: FormEvent) {
    e.preventDefault();
    try {
      await apiRequest<FeeInvoice>("/fees", {
        method: "POST",
        body: JSON.stringify({
          student_id: Number(form.student_id),
          title: form.title,
          semester: Number(form.semester),
          amount: Number(form.amount),
          due_date: form.due_date,
        }),
      });
      setShowCreate(false);
      onNotify("Fee invoice generated.");
      loadFees();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to create invoice");
    }
  }

  async function handlePay(e: FormEvent) {
    e.preventDefault();
    if (!payingInvoice) return;
    try {
      await apiRequest<FeeInvoice>(`/fees/${payingInvoice.id}/pay`, {
        method: "POST",
        body: JSON.stringify({ payment_method: paymentMethod }),
      });
      onNotify(`Payment confirmed for ${payingInvoice.invoice_no}.`);
      setPayingInvoice(null);
      loadFees();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Payment failed");
    }
  }

  const totalCollected = fees.filter((f) => f.status === "paid").reduce((s, f) => s + f.amount, 0);
  const totalDue = fees.filter((f) => f.status !== "paid").reduce((s, f) => s + f.amount, 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Paid Invoices (Filtered)</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{formatINR(totalCollected)}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Outstanding / Overdue</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{formatINR(totalDue)}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="ALL">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="overdue">Overdue</option>
          <option value="paid">Paid</option>
        </select>

        {role === "admin" && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Generate Invoice
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
              <th className="py-3 px-4">Invoice</th>
              <th className="py-3 px-4">Student</th>
              <th className="py-3 px-4">Description</th>
              <th className="py-3 px-4">Amount</th>
              <th className="py-3 px-4">Due Date</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {fees.map((f) => (
              <tr key={f.id} className="hover:bg-slate-50/70">
                <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-700">{f.invoice_no}</td>
                <td className="py-3 px-4">
                  <div className="font-medium text-slate-900">{f.student_name}</div>
                  <div className="text-xs text-slate-500">
                    {f.roll_no} • {f.department_code}
                  </div>
                </td>
                <td className="py-3 px-4 text-slate-700">{f.title}</td>
                <td className="py-3 px-4 font-semibold text-slate-900">{formatINR(f.amount)}</td>
                <td className="py-3 px-4 text-xs text-slate-600">{f.due_date}</td>
                <td className="py-3 px-4">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                      f.status === "paid"
                        ? "bg-emerald-50 text-emerald-700"
                        : f.status === "overdue"
                        ? "bg-rose-50 text-rose-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {f.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-right">
                  {f.status === "paid" ? (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5" /> {f.paid_date}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPayingInvoice(f)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      {role === "student" ? "Pay Now" : "Record Payment"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <Modal title="Generate Fee Invoice" onClose={() => setShowCreate(false)}>
          <form onSubmit={handleCreateInvoice} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Student</label>
              <select
                value={form.student_id}
                onChange={(e) => setForm({ ...form, student_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.roll_no} — {s.name} ({s.department_code})
                  </option>
                ))}
              </select>
            </div>
            <Input label="Fee Title" required value={form.title} onChange={(v) => setForm({ ...form, title: v })} />
            <div className="grid grid-cols-3 gap-3">
              <Input label="Semester" type="number" required value={form.semester} onChange={(v) => setForm({ ...form, semester: v })} />
              <Input label="Amount (INR)" type="number" required value={form.amount} onChange={(v) => setForm({ ...form, amount: v })} />
              <Input label="Due Date" type="date" required value={form.due_date} onChange={(v) => setForm({ ...form, due_date: v })} />
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm rounded-lg border border-slate-300 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 cursor-pointer">
                Issue Invoice
              </button>
            </div>
          </form>
        </Modal>
      )}

      {payingInvoice && (
        <Modal title={`Confirm Payment — ${payingInvoice.invoice_no}`} onClose={() => setPayingInvoice(null)}>
          <form onSubmit={handlePay} className="space-y-4">
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-sm space-y-1">
              <div className="font-semibold text-slate-900">{payingInvoice.title}</div>
              <div className="text-xs text-slate-600">
                Student: {payingInvoice.student_name} ({payingInvoice.roll_no})
              </div>
              <div className="text-lg font-bold text-indigo-700 pt-1">
                {formatINR(payingInvoice.amount)}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="UPI / Instant Portal">UPI / Instant Portal</option>
                <option value="NetBanking">NetBanking</option>
                <option value="Debit / Credit Card">Debit / Credit Card</option>
                <option value="Bank Challan (Counter)">Bank Challan (Counter)</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayingInvoice(null)} className="px-4 py-2 text-sm rounded-lg border border-slate-300 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium cursor-pointer">
                Confirm & Mark Paid
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export function NoticesPanel({ role, onNotify }: CampusProps) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [category, setCategory] = useState("ALL");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    title: "",
    body: "",
    category: "academic",
    audience: "all",
    pinned: false,
  });

  async function loadNotices() {
    const q = category !== "ALL" ? `?category=${category}` : "";
    const rows = await apiRequest<Notice[]>(`/notices${q}`);
    setNotices(rows);
  }

  useEffect(() => {
    loadNotices();
  }, [category, role]);

  async function handlePublish(e: FormEvent) {
    e.preventDefault();
    try {
      await apiRequest<Notice>("/notices", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setShowModal(false);
      setForm({ title: "", body: "", category: "academic", audience: "all", pinned: false });
      onNotify("Campus notice published.");
      loadNotices();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to publish notice");
    }
  }

  async function handleDelete(id: number) {
    await apiRequest(`/notices/${id}`, { method: "DELETE" });
    onNotify("Notice removed.");
    loadNotices();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <div className="flex flex-wrap gap-2">
          {["ALL", "academic", "exam", "finance", "event", "general"].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer transition ${
                category === cat
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {cat === "ALL" ? "All Circulars" : cat}
            </button>
          ))}
        </div>

        {(role === "admin" || role === "faculty") && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Publish Notice
          </button>
        )}
      </div>

      <div className="space-y-3">
        {notices.map((n) => (
          <div key={n.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-xs font-semibold uppercase">
                  {n.category}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs capitalize">
                  Audience: {n.audience}
                </span>
                {n.pinned === 1 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-xs font-semibold">
                    <Pin className="h-3 w-3" /> Pinned
                  </span>
                )}
              </div>
              {role === "admin" && (
                <button
                  type="button"
                  onClick={() => handleDelete(n.id)}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  title="Delete notice"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            <h4 className="text-base font-semibold text-slate-900 mt-2.5 flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-indigo-600 shrink-0" />
              {n.title}
            </h4>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{n.body}</p>
            <div className="mt-3 text-xs text-slate-400">
              Posted by {n.author_name} • {new Date(n.created_at).toLocaleDateString()}
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <Modal title="Publish Campus Notice" onClose={() => setShowModal(false)}>
          <form onSubmit={handlePublish} className="space-y-3">
            <Input label="Notice Title" required value={form.title} onChange={(v) => setForm({ ...form, title: v })} placeholder="Revised Lab Schedule" />
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Circular Details</label>
              <textarea
                required
                rows={4}
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="Write announcement details..."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  <option value="academic">Academic</option>
                  <option value="exam">Examination</option>
                  <option value="finance">Finance</option>
                  <option value="event">Event</option>
                  <option value="general">General</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Audience</label>
                <select
                  value={form.audience}
                  onChange={(e) => setForm({ ...form, audience: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  <option value="all">Everyone</option>
                  <option value="students">Students Only</option>
                  <option value="faculty">Faculty Only</option>
                </select>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={form.pinned}
                onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
              />
              Pin notice to top of dashboard
            </label>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-sm rounded-lg border border-slate-300 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 cursor-pointer">
                Publish
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
