import { useEffect, useState, type FormEvent } from "react";
import { Check, Clock, MapPin, Plus, Save, Trash2 } from "lucide-react";
import { apiRequest } from "../api";
import type {
  AttendanceRosterItem,
  Course,
  Faculty,
  GradeRow,
  StudentAttendanceBreakdown,
  UserRole,
} from "../types";
import { Input, Modal } from "./PeoplePanel";

interface PanelProps {
  role: UserRole;
  onNotify: (msg: string) => void;
}

export function CoursesPanel({ role, onNotify }: PanelProps) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [facultyList, setFacultyList] = useState<Faculty[]>([]);
  const [department, setDepartment] = useState("ALL");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    code: "",
    title: "",
    department_code: "CSE",
    semester: "5",
    credits: "4",
    faculty_id: "",
    schedule_slot: "Mon / Wed 11:00 - 12:30",
    room: "TB-205",
  });

  async function loadData() {
    const params = new URLSearchParams();
    if (department !== "ALL") params.set("department", department);
    if (role !== "admin") params.set("mine", "true");
    const [courseRows, facRows] = await Promise.all([
      apiRequest<Course[]>(`/courses?${params.toString()}`),
      apiRequest<Faculty[]>("/faculty"),
    ]);
    setCourses(courseRows);
    setFacultyList(facRows);
  }

  useEffect(() => {
    loadData();
  }, [department, role]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    try {
      await apiRequest<Course>("/courses", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          semester: Number(form.semester),
          credits: Number(form.credits),
          faculty_id: form.faculty_id ? Number(form.faculty_id) : null,
        }),
      });
      setShowModal(false);
      setForm({
        code: "",
        title: "",
        department_code: "CSE",
        semester: "5",
        credits: "4",
        faculty_id: "",
        schedule_slot: "Mon / Wed 11:00 - 12:30",
        room: "TB-205",
      });
      onNotify("Course created and matching students enrolled.");
      loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to create course");
    }
  }

  async function handleDelete(id: number, code: string) {
    try {
      await apiRequest(`/courses/${id}`, { method: "DELETE" });
      onNotify(`Deleted course ${code}.`);
      loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to delete course");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <div className="flex items-center gap-3">
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">All Departments</option>
            <option value="CSE">CSE</option>
            <option value="ECE">ECE</option>
            <option value="ME">ME</option>
            <option value="BBA">BBA</option>
          </select>
          <span className="text-xs text-slate-500">
            Showing {courses.length} {role === "admin" ? "catalog" : "assigned/enrolled"} course(s)
          </span>
        </div>

        {role === "admin" && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Course
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {courses.map((c) => (
          <div key={c.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 text-xs font-bold">
                  {c.code}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  {c.department_code} • Sem {c.semester} • {c.credits} Cr
                </span>
              </div>
              <h4 className="text-base font-semibold text-slate-900">{c.title}</h4>
              <p className="text-xs text-slate-500 mt-1">
                Instructor: {c.faculty_name || "TBA"}
              </p>

              <div className="mt-4 space-y-2 text-xs text-slate-600 bg-slate-50 rounded-lg p-3">
                <div className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  <span>{c.schedule_slot}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  <span>Room {c.room}</span>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">{c.enrolled_count ?? 0} students enrolled</span>
              {role === "admin" && (
                <button
                  type="button"
                  onClick={() => handleDelete(c.id, c.code)}
                  className="text-rose-600 hover:text-rose-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <Modal title="Create Course & Timetable Slot" onClose={() => setShowModal(false)}>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input label="Course Code" required value={form.code} onChange={(v) => setForm({ ...form, code: v })} placeholder="CS504" />
              <Input label="Course Title" required value={form.title} onChange={(v) => setForm({ ...form, title: v })} placeholder="Computer Networks" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
                <select
                  value={form.department_code}
                  onChange={(e) => setForm({ ...form, department_code: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  <option value="CSE">CSE</option>
                  <option value="ECE">ECE</option>
                  <option value="ME">ME</option>
                  <option value="BBA">BBA</option>
                </select>
              </div>
              <Input label="Semester" type="number" required value={form.semester} onChange={(v) => setForm({ ...form, semester: v })} />
              <Input label="Credits" type="number" required value={form.credits} onChange={(v) => setForm({ ...form, credits: v })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Faculty Instructor</label>
              <select
                value={form.faculty_id}
                onChange={(e) => setForm({ ...form, faculty_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="">Select Instructor</option>
                {facultyList.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.department_code})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Schedule Slot" value={form.schedule_slot} onChange={(v) => setForm({ ...form, schedule_slot: v })} />
              <Input label="Room" value={form.room} onChange={(v) => setForm({ ...form, room: v })} />
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-sm rounded-lg border border-slate-300 text-slate-700 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 cursor-pointer">
                Create Course
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export function AttendancePanel({ role, onNotify }: PanelProps) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number | "">("");
  const [date, setDate] = useState("2026-12-06");
  const [roster, setRoster] = useState<AttendanceRosterItem[]>([]);
  const [studentBreakdown, setStudentBreakdown] = useState<StudentAttendanceBreakdown[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (role === "student") {
      apiRequest<{ breakdown: StudentAttendanceBreakdown[] }>("/attendance").then((data) => {
        setStudentBreakdown(data.breakdown);
      });
      return;
    }

    const mineParam = role === "faculty" ? "?mine=true" : "";
    apiRequest<Course[]>(`/courses${mineParam}`).then((list) => {
      setCourses(list);
      if (list.length > 0) setSelectedCourseId(list[0].id);
    });
  }, [role]);

  useEffect(() => {
    if (role === "student" || !selectedCourseId) return;
    apiRequest<{ roster: AttendanceRosterItem[] }>(
      `/attendance?courseId=${selectedCourseId}&date=${date}`
    ).then((res) => setRoster(res.roster));
  }, [role, selectedCourseId, date]);

  function setStatus(studentId: number, status: "present" | "late" | "absent") {
    setRoster((prev) =>
      prev.map((row) => (row.student_id === studentId ? { ...row, status } : row))
    );
  }

  async function handleSave() {
    if (!selectedCourseId) return;
    setSaving(true);
    try {
      await apiRequest("/attendance", {
        method: "POST",
        body: JSON.stringify({
          courseId: selectedCourseId,
          date,
          records: roster.map((r) => ({ student_id: r.student_id, status: r.status })),
        }),
      });
      onNotify(`Saved attendance for ${roster.length} student(s) on ${date}.`);
      const res = await apiRequest<{ roster: AttendanceRosterItem[] }>(
        `/attendance?courseId=${selectedCourseId}&date=${date}`
      );
      setRoster(res.roster);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to save attendance");
    } finally {
      setSaving(false);
    }
  }

  if (role === "student") {
    return (
      <div className="space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="text-base font-semibold text-slate-900 mb-1">Course-Wise Attendance</h3>
          <p className="text-xs text-slate-500 mb-5">
            Minimum 75% attendance is required for end-semester examination eligibility.
          </p>
          <div className="space-y-4">
            {studentBreakdown.map((item) => {
              const attended = item.present_count + item.late_count;
              const pct = item.total_classes > 0 ? Math.round((attended / item.total_classes) * 100) : 100;
              return (
                <div key={item.course_id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div>
                      <span className="text-xs font-bold text-indigo-600 mr-2">{item.code}</span>
                      <span className="text-sm font-semibold text-slate-900">{item.title}</span>
                      <span className="text-xs text-slate-500 ml-2">({item.faculty_name || "Faculty"})</span>
                    </div>
                    <span
                      className={`text-sm font-bold ${
                        pct >= 75 ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {pct}% ({attended}/{item.total_classes})
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${pct >= 75 ? "bg-emerald-500" : "bg-rose-500"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-2 flex gap-4 text-xs text-slate-500">
                    <span>Present: {item.present_count}</span>
                    <span>Late: {item.late_count}</span>
                    <span>Absent: {item.absent_count}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(Number(e.target.value))}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          />
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || roster.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save Attendance"}
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3 px-4">Roll No</th>
              <th className="py-3 px-4">Student Name</th>
              <th className="py-3 px-4">Cumulative</th>
              <th className="py-3 px-4 text-right">Mark Status ({date})</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {roster.map((row) => {
              const pct =
                row.total_classes > 0 ? Math.round((row.attended_classes / row.total_classes) * 100) : 100;
              return (
                <tr key={row.student_id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-indigo-700">
                    {row.roll_no}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900">{row.name}</td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    {pct}% ({row.attended_classes}/{row.total_classes})
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex justify-end gap-1.5">
                      {(["present", "late", "absent"] as const).map((st) => {
                        const active = row.status === st;
                        const styles =
                          st === "present"
                            ? active
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-white text-slate-600 border-slate-200 hover:border-emerald-400"
                            : st === "late"
                            ? active
                              ? "bg-amber-500 text-white border-amber-500"
                              : "bg-white text-slate-600 border-slate-200 hover:border-amber-400"
                            : active
                            ? "bg-rose-600 text-white border-rose-600"
                            : "bg-white text-slate-600 border-slate-200 hover:border-rose-400";
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setStatus(row.student_id, st)}
                            className={`px-3 py-1 rounded-md border text-xs font-semibold capitalize transition cursor-pointer ${styles}`}
                          >
                            {st}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function GradesPanel({ role, onNotify }: PanelProps) {
  const [grades, setGrades] = useState<GradeRow[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseFilter, setCourseFilter] = useState("ALL");
  const [edits, setEdits] = useState<Record<string, { internal: number; external: number }>>({});

  async function loadGrades() {
    const params = new URLSearchParams();
    if (courseFilter !== "ALL") params.set("courseId", courseFilter);
    const data = await apiRequest<GradeRow[]>(`/grades?${params.toString()}`);
    setGrades(data);
    const initialEdits: Record<string, { internal: number; external: number }> = {};
    for (const row of data) {
      initialEdits[`${row.student_id}-${row.course_id}`] = {
        internal: row.internal_marks,
        external: row.external_marks,
      };
    }
    setEdits(initialEdits);
  }

  useEffect(() => {
    if (role !== "student") {
      const mine = role === "faculty" ? "?mine=true" : "";
      apiRequest<Course[]>(`/courses${mine}`).then(setCourses);
    }
  }, [role]);

  useEffect(() => {
    loadGrades();
  }, [courseFilter, role]);

  async function saveRow(row: GradeRow) {
    const key = `${row.student_id}-${row.course_id}`;
    const values = edits[key];
    if (!values) return;
    try {
      await apiRequest("/grades", {
        method: "PUT",
        body: JSON.stringify({
          student_id: row.student_id,
          course_id: row.course_id,
          internal_marks: values.internal,
          external_marks: values.external,
        }),
      });
      onNotify(`Updated grade for ${row.student_name} (${row.course_code}) and recalculated CGPA.`);
      loadGrades();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to save grade");
    }
  }

  if (role === "student") {
    const totalCredits = grades.reduce((sum, g) => sum + g.credits, 0);
    const weightedPoints = grades.reduce((sum, g) => sum + g.grade_points * g.credits, 0);
    const cgpa = totalCredits > 0 ? (weightedPoints / totalCredits).toFixed(2) : "0.00";

    return (
      <div className="space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Official Semester Grade Card</h3>
            <p className="text-xs text-slate-500">Internal (30) + End-Semester Theory (70)</p>
          </div>
          <div className="px-4 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-right">
            <div className="text-[11px] font-semibold uppercase text-indigo-600">Cumulative GPA</div>
            <div className="text-2xl font-bold text-indigo-900">{cgpa} / 10.0</div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <th className="py-3 px-4">Course</th>
                <th className="py-3 px-4">Credits</th>
                <th className="py-3 px-4">Internal (/30)</th>
                <th className="py-3 px-4">External (/70)</th>
                <th className="py-3 px-4">Total (/100)</th>
                <th className="py-3 px-4">Grade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {grades.map((g) => (
                <tr key={`${g.student_id}-${g.course_id}`}>
                  <td className="py-3 px-4">
                    <span className="font-mono text-xs font-bold text-indigo-600 mr-2">{g.code}</span>
                    <span className="font-medium text-slate-900">{g.title}</span>
                  </td>
                  <td className="py-3 px-4 text-slate-600">{g.credits}</td>
                  <td className="py-3 px-4">{g.internal_marks}</td>
                  <td className="py-3 px-4">{g.external_marks}</td>
                  <td className="py-3 px-4 font-semibold">{g.total_marks}</td>
                  <td className="py-3 px-4">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-xs">
                      {g.grade_letter} ({g.grade_points})
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200">
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="ALL">All Assigned Courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.title}
            </option>
          ))}
        </select>
        <span className="text-xs text-slate-500">Edit marks inline and click Update to recompute CGPA</span>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
              <th className="py-3 px-4">Student</th>
              <th className="py-3 px-4">Course</th>
              <th className="py-3 px-4">Internal (/30)</th>
              <th className="py-3 px-4">External (/70)</th>
              <th className="py-3 px-4">Total</th>
              <th className="py-3 px-4">Grade</th>
              <th className="py-3 px-4 text-right">Save</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {grades.map((row) => {
              const key = `${row.student_id}-${row.course_id}`;
              const edit = edits[key] || {
                internal: row.internal_marks,
                external: row.external_marks,
              };
              return (
                <tr key={key} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">{row.student_name}</div>
                    <div className="text-xs font-mono text-slate-500">{row.roll_no}</div>
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-mono text-xs font-semibold text-indigo-700 mr-1.5">
                      {row.course_code}
                    </span>
                    <span className="text-slate-700">{row.course_title}</span>
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={edit.internal}
                      onChange={(e) =>
                        setEdits({
                          ...edits,
                          [key]: { ...edit, internal: Number(e.target.value) },
                        })
                      }
                      className="w-20 px-2 py-1 border border-slate-300 rounded-md text-sm"
                    />
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="number"
                      min={0}
                      max={70}
                      value={edit.external}
                      onChange={(e) =>
                        setEdits({
                          ...edits,
                          [key]: { ...edit, external: Number(e.target.value) },
                        })
                      }
                      className="w-20 px-2 py-1 border border-slate-300 rounded-md text-sm"
                    />
                  </td>
                  <td className="py-3 px-4 font-semibold">{edit.internal + edit.external}</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-xs font-bold">
                      {row.grade_letter}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => saveRow(row)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-indigo-600 text-white text-xs font-medium cursor-pointer transition"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Update
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
