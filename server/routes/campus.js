import { Router } from "express";
import { db } from "../db.js";
import { requireAuth, requireRole } from "../auth.js";

const router = Router();

// --- Fees & Invoices ---
router.get("/fees", requireAuth, (req, res) => {
  const { role, linkedId } = req.user;
  const { status = "ALL" } = req.query;

  const conditions = [];
  const params = [];

  if (role === "student" && linkedId) {
    conditions.push("f.student_id = ?");
    params.push(linkedId);
  }
  if (status && status !== "ALL") {
    conditions.push("f.status = ?");
    params.push(String(status));
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = db
    .prepare(
      `SELECT f.*, s.roll_no, s.name AS student_name, s.department_code
       FROM fees f
       JOIN students s ON s.id = f.student_id
       ${where}
       ORDER BY
         CASE f.status WHEN 'overdue' THEN 1 WHEN 'pending' THEN 2 ELSE 3 END,
         f.due_date ASC`
    )
    .all(...params);
  res.json(rows);
});

router.post("/fees", requireAuth, requireRole("admin"), (req, res) => {
  const { student_id, title, semester, amount, due_date } = req.body || {};
  if (!student_id || !title || !amount || !due_date) {
    return res.status(400).json({ error: "Student, title, amount, and due date are required" });
  }
  const invoiceNo = `INV-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 900))}`;
  const result = db
    .prepare(
      `INSERT INTO fees (invoice_no, student_id, title, semester, amount, due_date, status)
       VALUES (?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(invoiceNo, Number(student_id), String(title).trim(), Number(semester || 5), Number(amount), String(due_date));

  const created = db
    .prepare(
      `SELECT f.*, s.roll_no, s.name AS student_name, s.department_code
       FROM fees f JOIN students s ON s.id = f.student_id WHERE f.id = ?`
    )
    .get(Number(result.lastInsertRowid));
  res.status(201).json(created);
});

router.post("/fees/:id/pay", requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const fee = db.prepare("SELECT * FROM fees WHERE id = ?").get(id);
  if (!fee) return res.status(404).json({ error: "Invoice not found" });

  if (req.user.role === "student" && fee.student_id !== req.user.linkedId) {
    return res.status(403).json({ error: "You can only pay your own invoices" });
  }
  if (req.user.role === "faculty") {
    return res.status(403).json({ error: "Faculty cannot process student fee payments" });
  }

  const method = req.body?.payment_method || "UPI / Online Portal";
  const today = new Date().toISOString().slice(0, 10);

  db.prepare("UPDATE fees SET status = 'paid', paid_date = ?, payment_method = ? WHERE id = ?").run(
    today,
    String(method),
    id
  );

  const updated = db
    .prepare(
      `SELECT f.*, s.roll_no, s.name AS student_name, s.department_code
       FROM fees f JOIN students s ON s.id = f.student_id WHERE f.id = ?`
    )
    .get(id);
  res.json(updated);
});

// --- Notices & Circulars ---
router.get("/notices", requireAuth, (req, res) => {
  const { role } = req.user;
  const { category = "ALL" } = req.query;

  const conditions = [];
  const params = [];

  if (role === "student") {
    conditions.push("audience IN ('all', 'students')");
  } else if (role === "faculty") {
    conditions.push("audience IN ('all', 'faculty')");
  }
  if (category && category !== "ALL") {
    conditions.push("category = ?");
    params.push(String(category));
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = db
    .prepare(`SELECT * FROM notices ${where} ORDER BY pinned DESC, created_at DESC`)
    .all(...params);
  res.json(rows);
});

router.post("/notices", requireAuth, requireRole("admin", "faculty"), (req, res) => {
  const { title, body, category = "general", audience = "all", pinned = false } = req.body || {};
  if (!title || !body) {
    return res.status(400).json({ error: "Title and message body are required" });
  }
  const result = db
    .prepare(
      `INSERT INTO notices (title, body, category, audience, author_name, pinned, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(title).trim(),
      String(body).trim(),
      String(category),
      String(audience),
      req.user.name,
      pinned ? 1 : 0,
      new Date().toISOString()
    );

  const created = db.prepare("SELECT * FROM notices WHERE id = ?").get(Number(result.lastInsertRowid));
  res.status(201).json(created);
});

router.delete("/notices/:id", requireAuth, requireRole("admin"), (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare("DELETE FROM notices WHERE id = ?").run(id);
  if (info.changes === 0) return res.status(404).json({ error: "Notice not found" });
  res.json({ deleted: true, id });
});

export default router;
