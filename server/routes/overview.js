import { Router } from "express";
import { db } from "../db.js";
import { requireAuth } from "../auth.js";

const router = Router();

router.get("/departments", requireAuth, (_req, res) => {
  const departments = db
    .prepare(
      `SELECT d.*,
        (SELECT COUNT(*) FROM students s WHERE s.department_code = d.code) AS student_count,
        (SELECT COUNT(*) FROM faculty f WHERE f.department_code = d.code) AS faculty_count,
        (SELECT COUNT(*) FROM courses c WHERE c.department_code = d.code) AS course_count
       FROM departments d
       ORDER BY d.code`
    )
    .all();
  res.json(departments);
});

router.get("/dashboard", requireAuth, (req, res) => {
  const { role, linkedId } = req.user;

  const departments = db
    .prepare(
      `SELECT d.code, d.name,
        (SELECT COUNT(*) FROM students s WHERE s.department_code = d.code) AS students,
        (SELECT COUNT(*) FROM courses c WHERE c.department_code = d.code) AS courses
       FROM departments d
       ORDER BY d.code`
    )
    .all();

  const notices = db
    .prepare(
      `SELECT * FROM notices
       WHERE audience = 'all' OR audience = ?
       ORDER BY pinned DESC, created_at DESC
       LIMIT 5`
    )
    .all(role === "student" ? "students" : role === "faculty" ? "faculty" : "all");

  if (role === "student" && linkedId) {
    const student = db.prepare("SELECT * FROM students WHERE id = ?").get(linkedId);
    const attSummary = db
      .prepare(
        `SELECT
           COUNT(*) AS total_classes,
           SUM(CASE WHEN status IN ('present', 'late') THEN 1 ELSE 0 END) AS attended
         FROM attendance WHERE student_id = ?`
      )
      .get(linkedId);
    const pendingFees = db
      .prepare(
        `SELECT COALESCE(SUM(amount), 0) AS pending_amount, COUNT(*) AS pending_count
         FROM fees WHERE student_id = ? AND status != 'paid'`
      )
      .get(linkedId);
    const enrolledCourses = db
      .prepare(
        `SELECT c.*, f.name AS faculty_name
         FROM enrollments e
         JOIN courses c ON c.id = e.course_id
         LEFT JOIN faculty f ON f.id = c.faculty_id
         WHERE e.student_id = ?
         ORDER BY c.code`
      )
      .all(linkedId);

    const attendanceRate =
      attSummary.total_classes > 0
        ? Math.round((attSummary.attended / attSummary.total_classes) * 100)
        : 100;

    return res.json({
      role,
      student,
      kpis: {
        cgpa: student?.cgpa ?? 0,
        attendanceRate,
        enrolledCount: enrolledCourses.length,
        pendingFees: pendingFees.pending_amount,
        pendingInvoices: pendingFees.pending_count,
      },
      enrolledCourses,
      departments,
      notices,
    });
  }

  if (role === "faculty" && linkedId) {
    const facultyMember = db.prepare("SELECT * FROM faculty WHERE id = ?").get(linkedId);
    const myCourses = db
      .prepare(
        `SELECT c.*,
           (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS enrolled_count
         FROM courses c WHERE c.faculty_id = ? ORDER BY c.code`
      )
      .all(linkedId);
    const totalStudents = db
      .prepare(
        `SELECT COUNT(DISTINCT e.student_id) AS cnt
         FROM enrollments e
         JOIN courses c ON c.id = e.course_id
         WHERE c.faculty_id = ?`
      )
      .get(linkedId).cnt;
    const avgAtt = db
      .prepare(
        `SELECT ROUND(AVG(CASE WHEN a.status IN ('present','late') THEN 100.0 ELSE 0.0 END), 1) AS rate
         FROM attendance a
         JOIN courses c ON c.id = a.course_id
         WHERE c.faculty_id = ?`
      )
      .get(linkedId).rate;

    return res.json({
      role,
      facultyMember,
      kpis: {
        assignedCourses: myCourses.length,
        totalStudents,
        avgAttendance: avgAtt ?? 0,
        pendingGrades: db
          .prepare(
            `SELECT COUNT(*) AS cnt FROM enrollments e
             JOIN courses c ON c.id = e.course_id
             LEFT JOIN grades g ON g.student_id = e.student_id AND g.course_id = e.course_id
             WHERE c.faculty_id = ? AND g.id IS NULL`
          )
          .get(linkedId).cnt,
      },
      myCourses,
      departments,
      notices,
    });
  }

  // Admin dashboard overview
  const studentCount = db.prepare("SELECT COUNT(*) AS cnt FROM students").get().cnt;
  const facultyCount = db.prepare("SELECT COUNT(*) AS cnt FROM faculty").get().cnt;
  const courseCount = db.prepare("SELECT COUNT(*) AS cnt FROM courses").get().cnt;
  const feeSummary = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END), 0) AS collected,
         COALESCE(SUM(CASE WHEN status != 'paid' THEN amount ELSE 0 END), 0) AS outstanding
       FROM fees`
    )
    .get();
  const avgAttendance = db
    .prepare(
      `SELECT ROUND(AVG(CASE WHEN status IN ('present','late') THEN 100.0 ELSE 0.0 END), 1) AS rate
       FROM attendance`
    )
    .get().rate;

  return res.json({
    role,
    kpis: {
      totalStudents: studentCount,
      totalFaculty: facultyCount,
      totalCourses: courseCount,
      avgAttendance: avgAttendance ?? 0,
      feesCollected: feeSummary.collected,
      feesOutstanding: feeSummary.outstanding,
    },
    departments,
    notices,
  });
});

export default router;
