import { useEffect, useState, type FormEvent } from "react";
import { Plus, Search, Trash2, X } from "lucide-react";
import { apiRequest } from "../api";
import type { Faculty, Student, UserRole } from "../types";

interface StudentsPanelProps {
  role: UserRole;
  onNotify: (msg: string) => void;
}

export function StudentsPanel({ role, onNotify }: StudentsPanelProps) {
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    roll_no: "",
    name: "",
    email: "",
    phone: "+91-98765-20001",
    department_code: "CSE",
    semester: "5",
    batch: "2023-2027",
    guardian_name: "",
  });

  async function loadStudents() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (department !== "ALL") params.set("department", department);
      const data = await apiRequest<Student[]>(`/students?${params.toString()}`);
      setStudents(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(loadStudents, 150);
    return () => clearTimeout(t);
  }, [search, department]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    try {
      await apiRequest<Student>("/students", {
        method: "POST",
        body: JSON.stringify({ ...form, semester: Number(form.semester) }),
      });
      setShowModal(false);
      setForm({
        roll_no: "",
        name: "",
        email: "",
        phone: "+91-98765-20001",
        department_code: "CSE",
        semester: "5",
        batch: "2023-2027",
        guardian_name: "",
      });
      onNotify("Student admitted and auto-enrolled in matching courses.");
      loadStudents();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to add student");
    }
  }

  async function handleDelete(id: number, name: string) {
    try {
      await apiRequest(`/students/${id}`, { method: "DELETE" });
      onNotify(`Removed student record for ${name}.`);
      loadStudents();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Could not delete student");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <div className="flex flex-1 items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by roll no, name, or email..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">All Departments</option>
            <option value="CSE">CSE</option>
            <option value="ECE">ECE</option>
            <option value="ME">ME</option>
            <option value="BBA">BBA</option>
          </select>
        </div>

        {role === "admin" && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Admit Student
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Roll No</th>
                <th className="py-3 px-4">Student Name</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Sem / Batch</th>
                <th className="py-3 px-4">Attendance</th>
                <th className="py-3 px-4">CGPA</th>
                <th className="py-3 px-4">Status</th>
                {role === "admin" && <th className="py-3 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Loading student directory...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No matching students found.
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-indigo-700">
                      {s.roll_no}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{s.name}</div>
                      <div className="text-xs text-slate-500">{s.email}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-semibold">
                        {s.department_code}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      Sem {s.semester} <span className="text-slate-400">({s.batch})</span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          (s.attendance_pct ?? 100) >= 75 ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {s.attendance_pct ?? 100}%
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800">{s.cgpa.toFixed(2)}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 capitalize">
                        {s.status}
                      </span>
                    </td>
                    {role === "admin" && (
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(s.id, s.name)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50 cursor-pointer"
                          title="Delete student"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <Modal title="Admit New Student" onClose={() => setShowModal(false)}>
          <form onSubmit={handleAdd} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input label="Roll Number" required value={form.roll_no} onChange={(v) => setForm({ ...form, roll_no: v })} placeholder="24CSE010" />
              <Input label="Full Name" required value={form.name} onChange={(v) => setForm({ ...form, name: v })} placeholder="Riya Kulkarni" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Email" type="email" required value={form.email} onChange={(v) => setForm({ ...form, email: v })} placeholder="riya@student.edupulse.edu" />
              <Input label="Phone" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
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
              <Input label="Batch" value={form.batch} onChange={(v) => setForm({ ...form, batch: v })} />
            </div>
            <Input label="Guardian Name" value={form.guardian_name} onChange={(v) => setForm({ ...form, guardian_name: v })} placeholder="Parent / Guardian" />
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-sm rounded-lg border border-slate-300 text-slate-700 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 cursor-pointer">
                Save Student
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export function FacultyPanel({ role, onNotify }: StudentsPanelProps) {
  const [faculty, setFaculty] = useState<Faculty[]>([]);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("ALL");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    employee_id: "",
    name: "",
    email: "",
    phone: "+91-98110-30001",
    department_code: "CSE",
    designation: "Assistant Professor",
    specialization: "",
  });

  async function loadFaculty() {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (department !== "ALL") params.set("department", department);
    const data = await apiRequest<Faculty[]>(`/faculty?${params.toString()}`);
    setFaculty(data);
  }

  useEffect(() => {
    const t = setTimeout(loadFaculty, 150);
    return () => clearTimeout(t);
  }, [search, department]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    try {
      await apiRequest<Faculty>("/faculty", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setShowModal(false);
      setForm({
        employee_id: "",
        name: "",
        email: "",
        phone: "+91-98110-30001",
        department_code: "CSE",
        designation: "Assistant Professor",
        specialization: "",
      });
      onNotify("Faculty member added to directory.");
      loadFaculty();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to add faculty");
    }
  }

  async function handleDelete(id: number, name: string) {
    try {
      await apiRequest(`/faculty/${id}`, { method: "DELETE" });
      onNotify(`Removed ${name} from faculty directory.`);
      loadFaculty();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <div className="flex flex-1 items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search faculty or specialization..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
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
        </div>

        {role === "admin" && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Faculty
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {faculty.map((f) => (
          <div key={f.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-mono font-semibold text-indigo-600">{f.employee_id}</span>
                  <h4 className="text-base font-semibold text-slate-900 mt-0.5">{f.name}</h4>
                  <p className="text-xs text-slate-500">{f.designation}</p>
                </div>
                <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold">
                  {f.department_code}
                </span>
              </div>
              <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                <div>
                  <span className="text-slate-400">Specialization:</span> {f.specialization}
                </div>
                <div>
                  <span className="text-slate-400">Email:</span> {f.email}
                </div>
                <div>
                  <span className="text-slate-400">Phone:</span> {f.phone}
                </div>
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">{f.course_count ?? 0} assigned courses</span>
              {role === "admin" && (
                <button
                  type="button"
                  onClick={() => handleDelete(f.id, f.name)}
                  className="text-rose-600 hover:text-rose-700 font-medium cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <Modal title="Add Faculty Member" onClose={() => setShowModal(false)}>
          <form onSubmit={handleAdd} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input label="Employee ID" required value={form.employee_id} onChange={(v) => setForm({ ...form, employee_id: v })} placeholder="FAC-109" />
              <Input label="Full Name" required value={form.name} onChange={(v) => setForm({ ...form, name: v })} placeholder="Dr. Sanjay Patel" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Email" type="email" required value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
              <Input label="Phone" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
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
              <Input label="Designation" required value={form.designation} onChange={(v) => setForm({ ...form, designation: v })} />
            </div>
            <Input label="Specialization" value={form.specialization} onChange={(v) => setForm({ ...form, specialization: v })} placeholder="Cloud Computing" />
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-sm rounded-lg border border-slate-300 text-slate-700 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 cursor-pointer">
                Save Faculty
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Input({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  placeholder = "",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-700 mb-1">{label}</label>
      <input
        type={type}
        required={required}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}
