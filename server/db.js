import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { hashPassword } from "./auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, "data");
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, "college-erp.db");
export const db = new DatabaseSync(dbPath);

db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

/**
 * Convert numeric total marks (0-100) to letter grade and 10-point grade value.
 */
export function computeGrade(total) {
  if (total >= 90) return { letter: "A+", points: 10 };
  if (total >= 80) return { letter: "A", points: 9 };
  if (total >= 70) return { letter: "B+", points: 8 };
  if (total >= 60) return { letter: "B", points: 7 };
  if (total >= 50) return { letter: "C", points: 6 };
  if (total >= 40) return { letter: "D", points: 5 };
  return { letter: "F", points: 0 };
}

/**
 * Recompute and persist a student's CGPA from their graded courses.
 */
export function recalculateStudentCgpa(studentId) {
  const row = db
    .prepare(
      `SELECT ROUND(SUM(g.grade_points * c.credits) * 1.0 / NULLIF(SUM(c.credits), 0), 2) AS cgpa
       FROM grades g
       JOIN courses c ON c.id = g.course_id
       WHERE g.student_id = ?`
    )
    .get(studentId);
  if (row && row.cgpa !== null) {
    db.prepare("UPDATE students SET cgpa = ? WHERE id = ?").run(row.cgpa, studentId);
  }
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      head_name TEXT NOT NULL,
      building TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS faculty (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT NOT NULL,
      department_code TEXT NOT NULL,
      designation TEXT NOT NULL,
      specialization TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      FOREIGN KEY (department_code) REFERENCES departments(code)
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      roll_no TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT NOT NULL,
      department_code TEXT NOT NULL,
      semester INTEGER NOT NULL,
      batch TEXT NOT NULL,
      guardian_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      cgpa REAL NOT NULL DEFAULT 0,
      FOREIGN KEY (department_code) REFERENCES departments(code)
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'faculty', 'student')),
      linked_id INTEGER,
      avatar_initials TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      department_code TEXT NOT NULL,
      semester INTEGER NOT NULL,
      credits INTEGER NOT NULL,
      faculty_id INTEGER,
      schedule_slot TEXT NOT NULL,
      room TEXT NOT NULL,
      FOREIGN KEY (department_code) REFERENCES departments(code),
      FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      course_id INTEGER NOT NULL,
      UNIQUE (student_id, course_id),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      course_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'late')),
      UNIQUE (student_id, course_id, date),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS grades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      course_id INTEGER NOT NULL,
      internal_marks REAL NOT NULL DEFAULT 0,
      external_marks REAL NOT NULL DEFAULT 0,
      total_marks REAL NOT NULL DEFAULT 0,
      grade_letter TEXT NOT NULL,
      grade_points REAL NOT NULL,
      semester INTEGER NOT NULL,
      UNIQUE (student_id, course_id),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS fees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_no TEXT UNIQUE NOT NULL,
      student_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      semester INTEGER NOT NULL,
      amount REAL NOT NULL,
      due_date TEXT NOT NULL,
      paid_date TEXT,
      status TEXT NOT NULL CHECK (status IN ('paid', 'pending', 'overdue')),
      payment_method TEXT,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('academic', 'exam', 'finance', 'event', 'general')),
      audience TEXT NOT NULL CHECK (audience IN ('all', 'students', 'faculty')),
      author_name TEXT NOT NULL,
      pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);

  const deptCount = db.prepare("SELECT COUNT(*) AS count FROM departments").get().count;
  if (deptCount === 0) {
    seedDatabase();
  }
}

function seedDatabase() {
  const insertDept = db.prepare(
    "INSERT INTO departments (code, name, head_name, building) VALUES (?, ?, ?, ?)"
  );
  const departments = [
    ["CSE", "Computer Science & Engineering", "Dr. Aravind Mehta", "Turing Block"],
    ["ECE", "Electronics & Communication", "Dr. Nandini Rao", "Maxwell Block"],
    ["ME", "Mechanical Engineering", "Dr. Vikramaditya Sen", "Newton Block"],
    ["BBA", "Business Administration", "Dr. Kavita Kulkarni", "Chanakya Hall"],
  ];
  for (const d of departments) insertDept.run(...d);

  const insertFaculty = db.prepare(
    `INSERT INTO faculty (employee_id, name, email, phone, department_code, designation, specialization, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const facultyRows = [
    ["FAC-101", "Dr. Aravind Mehta", "aravind.mehta@edupulse.edu", "+91-98110-22011", "CSE", "Professor & HOD", "Distributed Systems", "active"],
    ["FAC-102", "Prof. Sneha Iyer", "sneha.iyer@edupulse.edu", "+91-98110-22012", "CSE", "Associate Professor", "Machine Learning", "active"],
    ["FAC-103", "Dr. Nandini Rao", "nandini.rao@edupulse.edu", "+91-98110-22013", "ECE", "Professor & HOD", "VLSI & Embedded Systems", "active"],
    ["FAC-104", "Prof. Rohan Deshmukh", "rohan.deshmukh@edupulse.edu", "+91-98110-22014", "ME", "Assistant Professor", "Thermodynamics & CAD", "active"],
    ["FAC-105", "Dr. Kavita Kulkarni", "kavita.kulkarni@edupulse.edu", "+91-98110-22015", "BBA", "Professor & HOD", "Corporate Finance", "active"],
  ];
  for (const f of facultyRows) insertFaculty.run(...f);

  const insertStudent = db.prepare(
    `INSERT INTO students (roll_no, name, email, phone, department_code, semester, batch, guardian_name, status, cgpa)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const studentRows = [
    ["23CSE001", "Aarav Sharma", "aarav.sharma@student.edupulse.edu", "+91-98765-10001", "CSE", 5, "2023-2027", "Rajesh Sharma", "active", 9.1],
    ["23CSE002", "Diya Verma", "diya.verma@student.edupulse.edu", "+91-98765-10002", "CSE", 5, "2023-2027", "Sunil Verma", "active", 8.8],
    ["23CSE003", "Kabir Nair", "kabir.nair@student.edupulse.edu", "+91-98765-10003", "CSE", 5, "2023-2027", "Meera Nair", "active", 8.3],
    ["23CSE004", "Ishita Bose", "ishita.bose@student.edupulse.edu", "+91-98765-10004", "CSE", 5, "2023-2027", "Subrata Bose", "active", 9.4],
    ["23ECE001", "Pranav Joshi", "pranav.joshi@student.edupulse.edu", "+91-98765-10005", "ECE", 5, "2023-2027", "Anil Joshi", "active", 8.5],
    ["23ECE002", "Ananya Reddy", "ananya.reddy@student.edupulse.edu", "+91-98765-10006", "ECE", 5, "2023-2027", "Srinivas Reddy", "active", 8.9],
    ["24ME001", "Siddharth Malhotra", "siddharth.m@student.edupulse.edu", "+91-98765-10007", "ME", 3, "2024-2028", "Vikram Malhotra", "active", 7.9],
    ["24BBA001", "Tara Kapoor", "tara.kapoor@student.edupulse.edu", "+91-98765-10008", "BBA", 3, "2024-2028", "Neha Kapoor", "active", 8.7],
  ];
  for (const s of studentRows) insertStudent.run(...s);

  const defaultPass = hashPassword("demo1234");
  const insertUser = db.prepare(
    `INSERT INTO users (name, email, password_hash, role, linked_id, avatar_initials)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  insertUser.run("Dr. Meera Krishnan (Registrar)", "admin@edupulse.edu", defaultPass, "admin", null, "MK");
  insertUser.run("Prof. Sneha Iyer", "sneha.iyer@edupulse.edu", defaultPass, "faculty", 2, "SI");
  insertUser.run("Aarav Sharma", "aarav.sharma@student.edupulse.edu", defaultPass, "student", 1, "AS");

  const insertCourse = db.prepare(
    `INSERT INTO courses (code, title, department_code, semester, credits, faculty_id, schedule_slot, room)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const courses = [
    ["CS501", "Operating Systems", "CSE", 5, 4, 1, "Mon / Wed 09:00 - 10:30", "TB-201"],
    ["CS502", "Machine Learning Foundations", "CSE", 5, 4, 2, "Tue / Thu 10:45 - 12:15", "TB-304"],
    ["CS503", "Database Management Systems", "CSE", 5, 3, 2, "Mon / Fri 14:00 - 15:30", "TB-108"],
    ["EC501", "Digital Signal Processing", "ECE", 5, 4, 3, "Tue / Thu 09:00 - 10:30", "MB-102"],
    ["ME301", "Engineering Thermodynamics", "ME", 3, 4, 4, "Wed / Fri 11:00 - 12:30", "NB-204"],
    ["BB301", "Financial Accounting & Strategy", "BBA", 3, 3, 5, "Mon / Wed 11:00 - 12:30", "CH-105"],
  ];
  for (const c of courses) insertCourse.run(...c);

  const insertEnroll = db.prepare("INSERT INTO enrollments (student_id, course_id) VALUES (?, ?)");
  for (const studentId of [1, 2, 3, 4]) {
    for (const courseId of [1, 2, 3]) insertEnroll.run(studentId, courseId);
  }
  for (const studentId of [5, 6]) insertEnroll.run(studentId, 4);
  insertEnroll.run(7, 5);
  insertEnroll.run(8, 6);

  const insertAtt = db.prepare(
    "INSERT INTO attendance (student_id, course_id, date, status) VALUES (?, ?, ?, ?)"
  );
  const dates = ["2026-11-24", "2026-11-26", "2026-11-28", "2026-12-01", "2026-12-03", "2026-12-05"];
  const attPattern = {
    1: ["present", "present", "present", "present", "late", "present"],
    2: ["present", "present", "absent", "present", "present", "present"],
    3: ["present", "absent", "absent", "present", "late", "present"],
    4: ["present", "present", "present", "present", "present", "present"],
  };
  for (const studentId of [1, 2, 3, 4]) {
    for (const courseId of [1, 2, 3]) {
      dates.forEach((d, idx) => {
        const status =
          courseId === 2 && studentId === 3 && idx === 4
            ? "absent"
            : attPattern[studentId][idx];
        insertAtt.run(studentId, courseId, d, status);
      });
    }
  }
  dates.forEach((d, idx) => {
    insertAtt.run(5, 4, d, idx === 2 ? "absent" : "present");
    insertAtt.run(6, 4, d, "present");
    insertAtt.run(7, 5, d, idx === 1 || idx === 4 ? "absent" : "present");
    insertAtt.run(8, 6, d, idx === 0 ? "late" : "present");
  });

  const insertGrade = db.prepare(
    `INSERT INTO grades (student_id, course_id, internal_marks, external_marks, total_marks, grade_letter, grade_points, semester)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const seedGrades = [
    [1, 1, 27, 64, 5],
    [1, 2, 28, 65, 5],
    [1, 3, 26, 60, 5],
    [2, 1, 25, 61, 5],
    [2, 2, 27, 62, 5],
    [2, 3, 24, 58, 5],
    [3, 1, 23, 56, 5],
    [3, 2, 24, 54, 5],
    [3, 3, 22, 57, 5],
    [4, 1, 29, 67, 5],
    [4, 2, 29, 68, 5],
    [4, 3, 28, 65, 5],
    [5, 4, 26, 59, 5],
    [6, 4, 27, 63, 5],
    [7, 5, 22, 55, 3],
    [8, 6, 26, 61, 3],
  ];
  for (const [sid, cid, internal, external, sem] of seedGrades) {
    const total = internal + external;
    const { letter, points } = computeGrade(total);
    insertGrade.run(sid, cid, internal, external, total, letter, points, sem);
  }
  for (const sid of [1, 2, 3, 4, 5, 6, 7, 8]) {
    recalculateStudentCgpa(sid);
  }

  const insertFee = db.prepare(
    `INSERT INTO fees (invoice_no, student_id, title, semester, amount, due_date, paid_date, status, payment_method)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const seedFees = [
    ["INV-2026-001", 1, "Semester 5 Tuition & Lab Fee", 5, 65000, "2026-08-15", "2026-08-10", "paid", "UPI / NetBanking"],
    ["INV-2026-002", 1, "Examination & Hostel Fee", 5, 18500, "2026-12-20", null, "pending", null],
    ["INV-2026-003", 2, "Semester 5 Tuition & Lab Fee", 5, 65000, "2026-08-15", "2026-08-12", "paid", "Credit Card"],
    ["INV-2026-004", 3, "Semester 5 Tuition & Lab Fee", 5, 65000, "2026-08-15", null, "overdue", null],
    ["INV-2026-005", 4, "Semester 5 Tuition & Lab Fee", 5, 65000, "2026-08-15", "2026-08-05", "paid", "NetBanking"],
    ["INV-2026-006", 5, "Semester 5 Tuition & Lab Fee", 5, 62000, "2026-08-15", "2026-08-14", "paid", "UPI"],
    ["INV-2026-007", 6, "Examination Fee", 5, 4500, "2026-12-18", null, "pending", null],
    ["INV-2026-008", 7, "Semester 3 Tuition Fee", 3, 58000, "2026-08-20", null, "overdue", null],
    ["INV-2026-009", 8, "Semester 3 Tuition Fee", 3, 52000, "2026-08-20", "2026-08-18", "paid", "NetBanking"],
  ];
  for (const fee of seedFees) insertFee.run(...fee);

  const insertNotice = db.prepare(
    `INSERT INTO notices (title, body, category, audience, author_name, pinned, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const seedNotices = [
    [
      "End-Semester Theory Examination Schedule Released",
      "End-semester examinations for Odd Semesters (Sem 3 & Sem 5) begin on December 18, 2026. Hall tickets will be issued once attendance >= 75% and pending exam fees are cleared.",
      "exam",
      "all",
      "Controller of Examinations",
      1,
      "2026-12-04T09:30:00Z",
    ],
    [
      "Final Deadline for Internal Marks Submission",
      "All faculty members are requested to finalize and lock internal assessment marks on the Faculty Portal before December 12, 2026 at 5:00 PM.",
      "academic",
      "faculty",
      "Dean of Academics",
      1,
      "2026-12-03T14:15:00Z",
    ],
    [
      "Winter Tech Symposium & Hackathon Registration",
      "The CSE & ECE Departments are hosting EduHack 2026 on December 14-15 at Turing Block Auditorium. Teams of 2-4 students may register at the Student Affairs desk.",
      "event",
      "students",
      "Student Council",
      0,
      "2026-12-02T11:00:00Z",
    ],
    [
      "Pending Fee Clearance Reminder",
      "Students with pending or overdue fee invoices are advised to settle their dues before December 15 to avoid late surcharge and exam hall ticket hold.",
      "finance",
      "students",
      "Accounts Office",
      0,
      "2026-12-01T10:00:00Z",
    ],
  ];
  for (const n of seedNotices) insertNotice.run(...n);
}
