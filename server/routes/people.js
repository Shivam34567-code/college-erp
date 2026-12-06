import { Router } from "express";
import { db } from "../db.js";
import { requireAuth, requireRole } from "../auth.js";

const router = Router();

// --- Students ---
router.get("/students", requireAuth, (req, res) => {
  const { search = "", department = "", semester = "" } = req.query;
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push("(LOWER(s.name) LIKE ? OR LOWER(s.roll_no) LIKE ? OR LOWER(s.email) LIKE ?)");
    const q = `%${String(search).toLowerCase()}%`;
    params.push(q, q, q);
  }
  if (department && department !== "ALL") {
    conditions.push("s.department_code = ?");
    params.push(String(department));
  }
  if (semester && semester !== "ALL") {
    conditions.push("s.semester = ?");
    params.push(Number(semester));
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = db
    .prepare(
      `SELECT s.*,
         ROUND(COALESCE((
           SELECT AVG(CASE WHEN a.status IN ('present','late') THEN 100.0 ELSE 0.0 END)
           FROM attendance a WHERE a.student_id = s.id
         ), 100), 1) AS attendance_pct
       FROM students s
       ${where}
       ORDER BY s.roll_no ASC`
    )
    .all(...params);
  res.json(rows);
});

router.post("/students", requireAuth, requireRole("admin"), (req, res) => {
  const { roll_no, name, email, phone, department_code, semester, batch, guardian_name, status = "active" } =
    req.body || {};

  if (!roll_no || !name || !email || !department_code || !semester) {
    return res.status(400).json({ error: "Roll number, name, email, department, and semester are required" });
  }

  try {
    const result = db
      .prepare(
        `INSERT INTO students (roll_no, name, email, phone, department_code, semester, batch, guardian_name, status, cgpa)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
      )
      .run(
        String(roll_no).trim(),
        String(name).trim(),
        String(email).trim(),
        String(phone || "+91-90000-00000").trim(),
        String(department_code).trim(),
        Number(semester),
        String(batch || "2024-2028").trim(),
        String(guardian_name || "Parent / Guardian").trim(),
        String(status)
      );

    const newStudentId = Number(result.lastInsertRowid);
    // Auto-enroll in matching department & semester courses
    const matchingCourses = db
      .prepare("SELECT id FROM courses WHERE department_code = ? AND semester = ?")
      .all(String(department_code).trim(), Number(semester));
    const enrollStmt = db.prepare("INSERT OR IGNORE INTO enrollments (student_id, course_id) VALUES (?, ?)");
    for (const c of matchingCourses) {
      enrollStmt.run(newStudentId, c.id);
    }

    const created = db.prepare("SELECT * FROM students WHERE id = ?").get(newStudentId);
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message || "Could not create student" });
  }
});

router.put("/students/:id", requireAuth, requireRole("admin"), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT * FROM students WHERE id = ?").get(id);
  if (!existing) return res.status(404).json({ error: "Student not found" });

  const {
    roll_no = existing.roll_no,
    name = existing.name,
    email = existing.email,
    phone = existing.phone,
    department_code = existing.department_code,
    semester = existing.semester,
    batch = existing.batch,
    guardian_name = existing.guardian_name,
    status = existing.status,
  } = req.body || {};

  try {
    db.prepare(
      `UPDATE students
       SET roll_no = ?, name = ?, email = ?, phone = ?, department_code = ?,
           semester = ?, batch = ?, guardian_name = ?, status = ?
       WHERE id = ?`
    ).run(roll_no, name, email, phone, department_code, Number(semester), batch, guardian_name, status, id);
    res.json(db.prepare("SELECT * FROM students WHERE id = ?").get(id));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete("/students/:id", requireAuth, requireRole("admin"), (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare("DELETE FROM students WHERE id = ?").run(id);
  if (info.changes === 0) return res.status(404).json({ error: "Student not found" });
  res.json({ deleted: true, id });
});

// --- Faculty ---
router.get("/faculty", requireAuth, (req, res) => {
  const { search = "", department = "" } = req.query;
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push("(LOWER(f.name) LIKE ? OR LOWER(f.employee_id) LIKE ? OR LOWER(f.specialization) LIKE ?)");
    const q = `%${String(search).toLowerCase()}%`;
    params.push(q, q, q);
  }
  if (department && department !== "ALL") {
    conditions.push("f.department_code = ?");
    params.push(String(department));
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = db
    .prepare(
      `SELECT f.*,
         (SELECT COUNT(*) FROM courses c WHERE c.faculty_id = f.id) AS course_count
       FROM faculty f
       ${where}
       ORDER BY f.employee_id ASC`
    )
    .all(...params);
  res.json(rows);
});

router.post("/faculty", requireAuth, requireRole("admin"), (req, res) => {
  const { employee_id, name, email, phone, department_code, designation, specialization, status = "active" } =
    req.body || {};
  if (!employee_id || !name || !email || !department_code || !designation) {
    return res.status(400).json({ error: "Employee ID, name, email, department, and designation are required" });
  }
  try {
    const result = db
      .prepare(
        `INSERT INTO faculty (employee_id, name, email, phone, department_code, designation, specialization, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        employee_id,
        name,
        email,
        phone || "+91-98110-00000",
        department_code,
        designation,
        specialization || "General Studies",
        status
      );
    res.status(201).json(db.prepare("SELECT * FROM faculty WHERE id = ?").get(Number(result.lastInsertRowid)));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete("/faculty/:id", requireAuth, requireRole("admin"), (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare("DELETE FROM faculty WHERE id = ?").run(id);
  if (info.changes === 0) return res.status(404).json({ error: "Faculty member not found" });
  res.json({ deleted: true, id });
});

export default router;
