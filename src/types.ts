export type UserRole = "admin" | "faculty" | "student";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  linkedId: number | null;
  avatarInitials: string;
  profile: Record<string, unknown> | null;
}

export interface Department {
  id: number;
  code: string;
  name: string;
  head_name: string;
  building: string;
  student_count?: number;
  faculty_count?: number;
  course_count?: number;
}

export interface Student {
  id: number;
  roll_no: string;
  name: string;
  email: string;
  phone: string;
  department_code: string;
  semester: number;
  batch: string;
  guardian_name: string;
  status: string;
  cgpa: number;
  attendance_pct?: number;
}

export interface Faculty {
  id: number;
  employee_id: string;
  name: string;
  email: string;
  phone: string;
  department_code: string;
  designation: string;
  specialization: string;
  status: string;
  course_count?: number;
}

export interface Course {
  id: number;
  code: string;
  title: string;
  department_code: string;
  semester: number;
  credits: number;
  faculty_id: number | null;
  faculty_name?: string | null;
  schedule_slot: string;
  room: string;
  enrolled_count?: number;
}

export interface AttendanceRosterItem {
  student_id: number;
  roll_no: string;
  name: string;
  department_code: string;
  semester: number;
  status: "present" | "absent" | "late";
  recorded: number;
  total_classes: number;
  attended_classes: number;
}

export interface StudentAttendanceBreakdown {
  course_id: number;
  code: string;
  title: string;
  credits: number;
  faculty_name: string | null;
  total_classes: number;
  present_count: number;
  late_count: number;
  absent_count: number;
}

export interface GradeRow {
  student_id: number;
  course_id: number;
  roll_no?: string;
  student_name?: string;
  department_code?: string;
  code?: string;
  title?: string;
  course_code?: string;
  course_title?: string;
  faculty_name?: string | null;
  credits: number;
  semester: number;
  internal_marks: number;
  external_marks: number;
  total_marks: number;
  grade_letter: string;
  grade_points: number;
}

export interface FeeInvoice {
  id: number;
  invoice_no: string;
  student_id: number;
  roll_no: string;
  student_name: string;
  department_code: string;
  title: string;
  semester: number;
  amount: number;
  due_date: string;
  paid_date: string | null;
  status: "paid" | "pending" | "overdue";
  payment_method: string | null;
}

export interface Notice {
  id: number;
  title: string;
  body: string;
  category: "academic" | "exam" | "finance" | "event" | "general";
  audience: "all" | "students" | "faculty";
  author_name: string;
  pinned: number;
  created_at: string;
}

export interface DashboardPayload {
  role: UserRole;
  kpis: Record<string, number>;
  departments: Array<{ code: string; name: string; students: number; courses: number }>;
  notices: Notice[];
  enrolledCourses?: Course[];
  myCourses?: Course[];
  student?: Student;
  facultyMember?: Faculty;
}
