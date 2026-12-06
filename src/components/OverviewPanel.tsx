import { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  CalendarCheck,
  CreditCard,
  Megaphone,
  Users,
  UserCheck,
  Building2,
} from "lucide-react";
import { apiRequest } from "../api";
import type { DashboardPayload } from "../types";

interface OverviewPanelProps {
  onNavigate: (tab: string) => void;
}

function formatINR(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function OverviewPanel({ onNavigate }: OverviewPanelProps) {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<DashboardPayload>("/dashboard")
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load dashboard");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-28 rounded-xl bg-slate-200/70" />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        {error || "Unable to load overview data."}
      </div>
    );
  }

  const maxDeptStudents = Math.max(...data.departments.map((d) => d.students), 1);

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      {data.role === "admin" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard
            label="Total Students"
            value={String(data.kpis.totalStudents)}
            sub="Active across 4 departments"
            icon={Users}
            color="bg-indigo-50 text-indigo-600"
            onClick={() => onNavigate("students")}
          />
          <KpiCard
            label="Faculty Members"
            value={String(data.kpis.totalFaculty)}
            sub={`${data.kpis.totalCourses} active courses`}
            icon={UserCheck}
            color="bg-emerald-50 text-emerald-600"
            onClick={() => onNavigate("faculty")}
          />
          <KpiCard
            label="Campus Attendance"
            value={`${data.kpis.avgAttendance}%`}
            sub="Present + late average"
            icon={CalendarCheck}
            color="bg-sky-50 text-sky-600"
            onClick={() => onNavigate("attendance")}
          />
          <KpiCard
            label="Fees Collected"
            value={formatINR(data.kpis.feesCollected)}
            sub={`${formatINR(data.kpis.feesOutstanding)} outstanding`}
            icon={CreditCard}
            color="bg-amber-50 text-amber-600"
            onClick={() => onNavigate("fees")}
          />
        </div>
      )}

      {data.role === "faculty" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard
            label="Assigned Courses"
            value={String(data.kpis.assignedCourses)}
            sub={data.facultyMember?.department_code || "Faculty"}
            icon={BookOpen}
            color="bg-indigo-50 text-indigo-600"
            onClick={() => onNavigate("courses")}
          />
          <KpiCard
            label="Students Taught"
            value={String(data.kpis.totalStudents)}
            sub="Enrolled in your sections"
            icon={Users}
            color="bg-emerald-50 text-emerald-600"
            onClick={() => onNavigate("students")}
          />
          <KpiCard
            label="Class Attendance"
            value={`${data.kpis.avgAttendance}%`}
            sub="Across your courses"
            icon={CalendarCheck}
            color="bg-sky-50 text-sky-600"
            onClick={() => onNavigate("attendance")}
          />
          <KpiCard
            label="Pending Grade Entries"
            value={String(data.kpis.pendingGrades)}
            sub="Awaiting final submission"
            icon={Award}
            color="bg-amber-50 text-amber-600"
            onClick={() => onNavigate("grades")}
          />
        </div>
      )}

      {data.role === "student" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard
            label="Current CGPA"
            value={data.kpis.cgpa.toFixed(2)}
            sub={`Semester ${data.student?.semester ?? 5} • ${data.student?.department_code ?? ""}`}
            icon={Award}
            color="bg-indigo-50 text-indigo-600"
            onClick={() => onNavigate("grades")}
          />
          <KpiCard
            label="Attendance Rate"
            value={`${data.kpis.attendanceRate}%`}
            sub={data.kpis.attendanceRate >= 75 ? "Eligible for exams (>=75%)" : "Below 75% threshold"}
            icon={CalendarCheck}
            color={data.kpis.attendanceRate >= 75 ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"}
            onClick={() => onNavigate("attendance")}
          />
          <KpiCard
            label="Enrolled Courses"
            value={String(data.kpis.enrolledCount)}
            sub={`Roll No: ${data.student?.roll_no ?? ""}`}
            icon={BookOpen}
            color="bg-sky-50 text-sky-600"
            onClick={() => onNavigate("courses")}
          />
          <KpiCard
            label="Pending Fees"
            value={formatINR(data.kpis.pendingFees)}
            sub={`${data.kpis.pendingInvoices} unpaid invoice(s)`}
            icon={CreditCard}
            color={data.kpis.pendingFees > 0 ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600"}
            onClick={() => onNavigate("fees")}
          />
        </div>
      )}

      {/* Middle Section: Department Distribution or Role Courses + Notices */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          {data.role === "admin" ? (
            <>
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">Department Enrollment</h3>
                  <p className="text-xs text-slate-500">Active students & courses per academic department</p>
                </div>
                <Building2 className="h-5 w-5 text-slate-400" />
              </div>
              <div className="space-y-4">
                {data.departments.map((dept) => {
                  const pct = Math.round((dept.students / maxDeptStudents) * 100);
                  return (
                    <div key={dept.code}>
                      <div className="flex items-center justify-between text-sm mb-1.5">
                        <span className="font-medium text-slate-800">
                          {dept.code} — <span className="text-slate-500 font-normal">{dept.name}</span>
                        </span>
                        <span className="text-xs font-semibold text-slate-700">
                          {dept.students} students • {dept.courses} courses
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                          style={{ width: `${Math.max(pct, 8)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {data.role === "faculty" ? "My Teaching Schedule" : "My Enrolled Courses"}
                  </h3>
                  <p className="text-xs text-slate-500">Active timetable slots for this semester</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate("courses")}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                >
                  View all →
                </button>
              </div>
              <div className="space-y-3">
                {(data.myCourses || data.enrolledCourses || []).map((course) => (
                  <div
                    key={course.id}
                    className="p-3.5 rounded-lg border border-slate-200 hover:border-indigo-200 bg-slate-50/50 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 text-xs font-semibold">
                          {course.code}
                        </span>
                        <span className="text-sm font-semibold text-slate-900">{course.title}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        {course.schedule_slot} • Room {course.room}
                        {course.faculty_name ? ` • ${course.faculty_name}` : ""}
                      </div>
                    </div>
                    <span className="text-xs font-medium text-slate-600 shrink-0">
                      {course.credits} Credits
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Notices Feed */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-indigo-600" />
              <h3 className="text-base font-semibold text-slate-900">Campus Notices</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("notices")}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
            >
              Notice board →
            </button>
          </div>
          <div className="space-y-3">
            {data.notices.map((notice) => (
              <div key={notice.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50/70">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
                    {notice.category}
                  </span>
                  {notice.pinned === 1 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                      Pinned
                    </span>
                  )}
                </div>
                <h4 className="text-sm font-semibold text-slate-900">{notice.title}</h4>
                <p className="text-xs text-slate-600 mt-1 line-clamp-2">{notice.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  color,
  onClick,
}: {
  label: string;
  value: string;
  sub: string;
  icon: typeof Users;
  color: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:border-indigo-300 hover:shadow-md transition cursor-pointer"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
        </div>
        <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${color}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <p className="text-xs text-slate-500 mt-3">{sub}</p>
    </button>
  );
}
