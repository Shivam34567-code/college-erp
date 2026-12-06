# EduPulse — Full-Stack College ERP System

A full-stack College Enterprise Resource Planning (ERP) web application with **Admin**, **Faculty**, and **Student** portals, built with **React 19**, **TypeScript**, **Tailwind CSS**, **Express**, and persistent **SQLite** (`node:sqlite`).

## Features

- **Role-Based Portals & Authentication**:
  - **Admin / Registrar**: Campus KPIs, Department Enrollment breakdown, Student Admissions CRUD, Faculty Directory CRUD, Course & Timetable management, Bulk Attendance, Grade Updates, Fee Invoice generation & payment recording, and Notice publishing.
  - **Faculty Portal**: Assigned teaching schedule, Bulk Attendance marking per course & date, inline Internal/External Grade entry with automated CGPA recalculation, and Notice publishing.
  - **Student Portal**: Academic dashboard (CGPA, Attendance %, Enrolled Courses, Pending Fees), Timetable, Course-wise Attendance breakdown, Official Grade Card, Online Fee Payment, and Campus Circulars.
- **Persistent SQLite Storage**: Auto-initializes and seeds `server/data/college-erp.db` on first run via Node 22's built-in `node:sqlite`.

## Quick Start

```bash
npm install
npm run dev
```

- Frontend (Vite): `http://localhost:5173`
- Backend API (Express): `http://localhost:4000`

### Production Build

```bash
npm run build
npm start
```

## Demo Credentials

All demo accounts use password `demo1234` (or use the one-click Demo Portal buttons on the login screen):
- **Admin**: `admin@edupulse.edu`
- **Faculty**: `sneha.iyer@edupulse.edu`
- **Student**: `aarav.sharma@student.edupulse.edu`
