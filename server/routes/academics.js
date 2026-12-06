import { Router } from "express";
import { computeGrade, db, recalculateStudentCgpa } from "../db.js";
import { requireAuth, requireRole } from "../auth.js";

const router = Router();

// --- Courses & Timetable ---
router.get("/courses", requireAuth, (req, res) => {
  const { role, linkedId } = req.user;
  const { department = "" } = req.query;

  let query = `
    SELECT c.*, f.name AS faculty_name,
      (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS enrolled_count
    FROM courses c
    LEFT JOIN faculty f ON f.id = c.faculty_id
  `;
  const conditions = [];
  const params = [];

  if (department && department !== "ALL") {
    conditions.push("c.department_code = ?");
    params.push(String(department));
  }
  if (role === "student" && linkedId && req.query.mine === "true") {
    conditions.push("c.id IN (SELECT course_id FROM enrollments WHERE student_id = ?)");
    params.push(linkedId);
  }
  if (role === "faculty" && linkedId && req.query.mine === "true") {
    conditions.push("c.faculty_id = ?");
    params.push(linkedId);
  }

  if (conditions.length) {
    query += ` WHERE ${conditions.join(" AND ")}`;
  }
  query += " ORDER BY c.code ASC";

  res.json(db.prepare(query).all(...params));
});

router.post("/courses", requireAuth, requireRole("admin"), (req, res) => {
  const { code, title, department_code, semester, credits, faculty_id, schedule_slot, room } = req.body || {};
  if (!code || !title || !department_code || !semester || !credits) {
    return res.status(400).json({ error: "Code, title, department, semester, and credits are required" });
  }
  try {
    const result = db
      .prepare(
        `INSERT INTO courses (code, title, department_code, semester, credits, faculty_id, schedule_slot, room)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(code).trim().toUpperCase(),
        String(title).trim(),
        String(department_code).trim(),
        Number(semester),
        Number(credits),
        faculty_id ? Number(faculty_id) : null,
        schedule_slot || "Mon / Wed 10:00 - 11:30",
        room || "TB-101"
      );

    const courseId = Number(result.lastInsertRowid);
    // Auto-enroll matching students
    const matchingStudents = db
      .prepare("SELECT id FROM students WHERE department_code = ? AND semester = ?")
      .all(String(department_code).trim(), Number(semester));
    const enroll = db.prepare("INSERT OR IGNORE INTO enrollments (student_id, course_id) VALUES (?, ?)");
    for (const s of matchingStudents) enroll.run(s.id, courseId);

    const created = db
      .prepare(
        `SELECT c.*, f.name AS faculty_name
         FROM courses c LEFT JOIN faculty f ON f.id = c.faculty_id WHERE c.id = ?`
      )
      .get(courseId);
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete("/courses/:id", requireAuth, requireRole("admin"), (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare("DELETE FROM courses WHERE id = ?").run(id);
  if (info.changes === 0) return res.status(404).json({ error: "Course not found" });
  res.json({ deleted: true, id });
});

// --- Attendance ---
router.get("/attendance", requireAuth, (req, res) => {
  const { role, linkedId } = req.user;
  const { courseId, date } = req.query;

  if (role === "student" && linkedId) {
    const breakdown = db
      .prepare(
        `SELECT c.id AS course_id, c.code, c.title, c.credits, f.name AS faculty_name,
           COUNT(a.id) AS total_classes,
           SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) AS present_count,
           SUM(CASE WHEN a.status = 'late' THEN 1 ELSE 0 END) AS late_count,
           SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) AS absent_count
         FROM enrollments e
         JOIN courses c ON c.id = e.course_id
         LEFT JOIN faculty f ON f.id = c.faculty_id
         LEFT JOIN attendance a ON a.course_id = c.id AND a.student_id = e.student_id
         WHERE e.student_id = ?
         GROUP BY c.id
         ORDER BY c.code`
      )
      .all(linkedId);
    const recent = db
      .prepare(
        `SELECT a.*, c.code, c.title
         FROM attendance a
         JOIN courses c ON c.id = a.course_id
         WHERE a.student_id = ?
         ORDER BY a.date DESC, c.code ASC
         LIMIT 30`
      )
      .all(linkedId);
    return res.json({ breakdown, recent });
  }

  // Faculty or Admin: roster for a course & date + summary stats
  const targetCourseId = courseId ? Number(courseId) : null;
  const targetDate = date ? String(date) : new Date().toISOString().slice(0, 10);

  if (!targetCourseId) {
    return res.json({ roster: [], summary: [] });
  }

  const roster = db
    .prepare(
      `SELECT s.id AS student_id, s.roll_no, s.name, s.department_code, s.semester,
         COALESCE(a.status, 'present') AS status,
         CASE WHEN a.id IS NULL THEN 0 ELSE 1 END AS recorded,
         (SELECT COUNT(*) FROM attendance a2 WHERE a2.student_id = s.id AND a2.course_id = ?) AS total_classes,
         (SELECT SUM(CASE WHEN a2.status IN ('present','late') THEN 1 ELSE 0 END)
          FROM attendance a2 WHERE a2.student_id = s.id AND a2.course_id = ?) AS attended_classes
       FROM enrollments e
       JOIN students s ON s.id = e.student_id
       LEFT JOIN attendance a ON a.student_id = s.id AND a.course_id = e.course_id AND a.date = ?
       WHERE e.course_id = ?
       ORDER BY s.roll_no ASC`
    )
    .all(targetCourseId, targetCourseId, targetDate, targetCourseId);

  const recentDates = db
    .prepare(
      `SELECT date,
         SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) AS present_count,
         SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) AS late_count,
         SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) AS absent_count
       FROM attendance
       WHERE course_id = ?
       GROUP BY date
       ORDER BY date DESC
       LIMIT 8`
    )
    .all(targetCourseId);

  return res.json({ date: targetDate, courseId: targetCourseId, roster, recentDates });
});

router.post("/attendance", requireAuth, requireRole("admin", "faculty"), (req, res) => {
  const { courseId, date, records } = req.body || {};
  if (!courseId || !date || !Array.isArray(records)) {
    return res.status(400).json({ error: "courseId, date, and records array are required" });
  }

  const upsert = db.prepare(
    `INSERT INTO attendance (student_id, course_id, date, status)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(student_id, course_id, date) DO UPDATE SET status = excluded.status`
  );

  for (const rec of records) {
    if (!["present", "absent", "late"].includes(rec.status)) continue;
    upsert.run(Number(rec.student_id), Number(courseId), String(date), rec.status);
  }

  res.json({ saved: records.length, courseId: Number(courseId), date });
});

// --- Grades & Exam Results ---
router.get("/grades", requireAuth, (req, res) => {
  const { role, linkedId } = req.user;
  const { courseId, semester } = req.query;

  if (role === "student" && linkedId) {
    const rows = db
      .prepare(
        `SELECT g.*, c.code, c.title, c.credits, f.name AS faculty_name
         FROM grades g
         JOIN courses c ON c.id = g.course_id
         LEFT JOIN faculty f ON f.id = c.faculty_id
         WHERE g.student_id = ?
         ORDER BY g.semester DESC, c.code ASC`
      )
      .all(linkedId);
    return res.json(rows);
  }

  const conditions = [];
  const params = [];
  if (courseId && courseId !== "ALL") {
    conditions.push("e.course_id = ?");
    params.push(Number(courseId));
  }
  if (semester && semester !== "ALL") {
    conditions.push("c.semester = ?");
    params.push(Number(semester));
  }
  if (role === "faculty" && linkedId) {
    conditions.push("c.faculty_id = ?");
    params.push(linkedId);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = db
    .prepare(
      `SELECT e.student_id, e.course_id, s.roll_no, s.name AS student_name, s.department_code,
         c.code AS course_code, c.title AS course_title, c.credits, c.semester,
         COALESCE(g.internal_marks, 0) AS internal_marks,
         COALESCE(g.external_marks, 0) AS external_marks,
         COALESCE(g.total_marks, 0) AS total_marks,
         COALESCE(g.grade_letter, 'Pending') AS grade_letter,
         COALESCE(g.grade_points, 0) AS grade_points
       FROM enrollments e
       JOIN students s ON s.id = e.student_id
       JOIN courses c ON c.id = e.course_id
       LEFT JOIN grades g ON g.student_id = e.student_id AND g.course_id = e.course_id
       ${where}
       ORDER BY c.code ASC, s.roll_no ASC`
    )
    .all(...params);
  return res.json(rows);
});

router.put("/grades", requireAuth, requireRole("admin", "faculty"), (req, res) => {
  const { student_id, course_id, internal_marks, external_marks } = req.body || {};
  if (!student_id || !course_id) {
    return res.status(400).json({ error: "student_id and course_id are required" });
  }
  const internal = Math.max(0, Math.min(30, Number(internal_marks ?? 0)));
  const external = Math.max(0, Math.min(70, Number(external_marks ?? 0)));
  const total = Math.round((internal + external) * 10) / 10;
  const { letter, points } = computeGrade(total);

  const course = db.prepare("SELECT semester FROM courses WHERE id = ?").get(Number(course_id));
  if (!course) return res.status(404).json({ error: "Course not found" });

  db.prepare(
    `INSERT INTO grades (student_id, course_id, internal_marks, external_marks, total_marks, grade_letter, grade_points, semester)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(student_id, course_id) DO UPDATE SET
       internal_marks = excluded.internal_marks,
       external_marks = excluded.external_marks,
       total_marks = excluded.total_marks,
       grade_letter = excluded.grade_letter,
       grade_points = excluded.grade_points`
  ).run(Number(student_id), Number(course_id), internal, external, total, letter, points, course.semester);

  recalculateStudentCgpa(Number(student_id));

  res.json({
    student_id: Number(student_id),
    course_id: Number(course_id),
    internal_marks: internal,
    external_marks: external,
    total_marks: total,
    grade_letter: letter,
    grade_points: points,
  });
});

export default router;
