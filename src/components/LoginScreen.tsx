import { useState, type FormEvent } from "react";
import { BookOpen, GraduationCap, ShieldCheck, UserCheck, ArrowRight, Lock, Mail } from "lucide-react";
import { apiRequest, setStoredToken } from "../api";
import type { AuthUser, UserRole } from "../types";

interface LoginScreenProps {
  onLogin: (user: AuthUser) => void;
}

const DEMO_CARDS: Array<{
  role: UserRole;
  title: string;
  subtitle: string;
  email: string;
  accent: string;
  icon: typeof ShieldCheck;
}> = [
  {
    role: "admin",
    title: "Admin / Registrar",
    subtitle: "Admissions, Fees, Courses, Faculty & Full ERP Control",
    email: "admin@edupulse.edu",
    accent: "border-indigo-200 bg-indigo-50/60 hover:border-indigo-400 text-indigo-700",
    icon: ShieldCheck,
  },
  {
    role: "faculty",
    title: "Faculty Portal",
    subtitle: "Assigned Classes, Attendance Marking & Grade Entry",
    email: "sneha.iyer@edupulse.edu",
    accent: "border-emerald-200 bg-emerald-50/60 hover:border-emerald-400 text-emerald-700",
    icon: UserCheck,
  },
  {
    role: "student",
    title: "Student Portal",
    subtitle: "Timetable, Attendance %, Grade Card & Fee Invoices",
    email: "aarav.sharma@student.edupulse.edu",
    accent: "border-amber-200 bg-amber-50/60 hover:border-amber-400 text-amber-700",
    icon: GraduationCap,
  },
];

export function LoginScreen({ onLogin }: LoginScreenProps) {
  const [email, setEmail] = useState("admin@edupulse.edu");
  const [password, setPassword] = useState("demo1234");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: AuthUser }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setStoredToken(data.token);
      onLogin(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(role: UserRole) {
    setError("");
    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: AuthUser }>("/auth/demo", {
        method: "POST",
        body: JSON.stringify({ role }),
      });
      setStoredToken(data.token);
      onLogin(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo sign in failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl grid md:grid-cols-12 bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200/20">
        {/* Left Institutional Panel */}
        <div className="md:col-span-5 bg-slate-900 text-white p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-8">
              <div className="h-11 w-11 rounded-xl bg-indigo-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
                <BookOpen className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">EduPulse ERP</h1>
                <p className="text-xs text-slate-400">Campus Academic & Operations Suite</p>
              </div>
            </div>

            <h2 className="text-2xl font-semibold leading-snug mb-3">
              Unified College Management Platform
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed mb-6">
              Manage student admissions, faculty directories, course timetables, daily attendance,
              examinations, fee invoices, and campus circulars from a single persistent portal.
            </p>

            <div className="space-y-3 text-xs text-slate-300">
              <div className="flex items-center gap-2.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Role-based Admin, Faculty & Student views
              </div>
              <div className="flex items-center gap-2.5">
                <span className="h-2 w-2 rounded-full bg-indigo-400" />
                Real-time SQLite database persistence
              </div>
              <div className="flex items-center gap-2.5">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                Automated CGPA & attendance percentage tracking
              </div>
            </div>
          </div>

          <div className="pt-8 mt-8 border-t border-slate-800 text-xs text-slate-400">
            Academic Year 2026–2027 • Odd Semester Active
          </div>
        </div>

        {/* Right Sign-in & Demo Portals */}
        <div className="md:col-span-7 p-8 md:p-10 bg-white">
          <div className="mb-6">
            <h3 className="text-xl font-bold text-slate-900">Sign in to EduPulse</h3>
            <p className="text-sm text-slate-500 mt-1">
              Use your institutional credentials or jump straight into a demo portal below.
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-lg bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Institutional Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="name@edupulse.edu"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
            >
              <span>{loading ? "Signing in..." : "Sign In"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-7 pt-6 border-t border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                One-Click Demo Portals
              </span>
              <span className="text-[11px] text-slate-400">Password: demo1234</span>
            </div>

            <div className="grid gap-2.5">
              {DEMO_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.role}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoLogin(card.role)}
                    className={`w-full text-left p-3 rounded-xl border transition flex items-center justify-between gap-3 cursor-pointer ${card.accent}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-white/90 shadow-sm flex items-center justify-center shrink-0">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{card.title}</div>
                        <div className="text-xs text-slate-600">{card.subtitle}</div>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 opacity-70" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
