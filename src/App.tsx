import { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  CalendarCheck,
  CreditCard,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { apiRequest, getStoredToken, setStoredToken } from "./api";
import type { AuthUser, UserRole } from "./types";
import { LoginScreen } from "./components/LoginScreen";
import { OverviewPanel } from "./components/OverviewPanel";
import { FacultyPanel, StudentsPanel } from "./components/PeoplePanel";
import { AttendancePanel, CoursesPanel, GradesPanel } from "./components/AcademicsPanel";
import { FeesPanel, NoticesPanel } from "./components/CampusPanel";

interface NavItem {
  id: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { id: "overview", label: "Dashboard", icon: LayoutDashboard, roles: ["admin", "faculty", "student"] },
  { id: "students", label: "Students", icon: Users, roles: ["admin", "faculty"] },
  { id: "faculty", label: "Faculty", icon: UserCheck, roles: ["admin"] },
  { id: "courses", label: "Courses & Timetable", icon: BookOpen, roles: ["admin", "faculty", "student"] },
  { id: "attendance", label: "Attendance", icon: CalendarCheck, roles: ["admin", "faculty", "student"] },
  { id: "grades", label: "Exams & Grades", icon: Award, roles: ["admin", "faculty", "student"] },
  { id: "fees", label: "Fee Management", icon: CreditCard, roles: ["admin", "student"] },
  { id: "notices", label: "Notices & Circulars", icon: Megaphone, roles: ["admin", "faculty", "student"] },
];

export function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [booting, setBooting] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setBooting(false);
      return;
    }
    apiRequest<AuthUser>("/auth/me")
      .then(setUser)
      .catch(() => setStoredToken(null))
      .finally(() => setBooting(false));
  }, []);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  }

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
    setActiveTab("overview");
  }

  async function handleQuickSwitch(role: UserRole) {
    try {
      const data = await apiRequest<{ token: string; user: AuthUser }>("/auth/demo", {
        method: "POST",
        body: JSON.stringify({ role }),
      });
      setStoredToken(data.token);
      setUser(data.user);
      setActiveTab("overview");
      notify(`Switched portal to ${data.user.name} (${role}).`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Switch failed");
    }
  }

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
        Loading EduPulse College ERP...
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onLogin={(u) => setUser(u)} />;
  }

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const currentTitle = visibleNav.find((item) => item.id === activeTab)?.label || "Dashboard";

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-indigo-500 flex items-center justify-center">
              <GraduationCap className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight">EduPulse ERP</div>
              <div className="text-[11px] text-slate-400 capitalize">{user.role} Portal</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Demo Role Switcher in Sidebar Footer */}
        <div className="p-3 border-t border-slate-800 space-y-2">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-1">
            Switch Demo Portal
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(["admin", "faculty", "student"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => handleQuickSwitch(r)}
                className={`py-1.5 rounded text-[11px] font-semibold capitalize cursor-pointer transition ${
                  user.role === r
                    ? "bg-indigo-500 text-white"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-slate-900">{currentTitle}</h1>
              <p className="text-xs text-slate-500 hidden sm:block">
                EduPulse Institute of Technology • Odd Semester 2026
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-semibold text-slate-900">{user.name}</div>
              <div className="text-xs text-slate-500">{user.email}</div>
            </div>
            <div className="h-9 w-9 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center">
              {user.avatarInitials}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {toast && (
            <div className="mb-4 rounded-xl bg-slate-900 text-white px-4 py-3 text-sm flex items-center justify-between shadow-lg">
              <span>{toast}</span>
              <button type="button" onClick={() => setToast(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {activeTab === "overview" && <OverviewPanel onNavigate={setActiveTab} />}
          {activeTab === "students" && <StudentsPanel role={user.role} onNotify={notify} />}
          {activeTab === "faculty" && <FacultyPanel role={user.role} onNotify={notify} />}
          {activeTab === "courses" && <CoursesPanel role={user.role} onNotify={notify} />}
          {activeTab === "attendance" && <AttendancePanel role={user.role} onNotify={notify} />}
          {activeTab === "grades" && <GradesPanel role={user.role} onNotify={notify} />}
          {activeTab === "fees" && <FeesPanel role={user.role} onNotify={notify} />}
          {activeTab === "notices" && <NoticesPanel role={user.role} onNotify={notify} />}
        </main>
      </div>
    </div>
  );
}

export default App;
