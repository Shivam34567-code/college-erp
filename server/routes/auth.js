import { Router } from "express";
import { db } from "../db.js";
import { requireAuth, signToken, verifyPassword } from "../auth.js";

const router = Router();

function buildAuthResponse(userRow) {
  let profile = null;
  if (userRow.role === "student" && userRow.linked_id) {
    profile = db.prepare("SELECT * FROM students WHERE id = ?").get(userRow.linked_id) || null;
  } else if (userRow.role === "faculty" && userRow.linked_id) {
    profile = db.prepare("SELECT * FROM faculty WHERE id = ?").get(userRow.linked_id) || null;
  }

  const user = {
    id: userRow.id,
    name: userRow.name,
    email: userRow.email,
    role: userRow.role,
    linkedId: userRow.linked_id,
    avatarInitials: userRow.avatar_initials,
    profile,
  };
  const token = signToken({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    linkedId: user.linkedId,
  });
  return { token, user };
}

router.post("/login", (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }
  const userRow = db
    .prepare("SELECT * FROM users WHERE LOWER(email) = LOWER(?)")
    .get(String(email).trim());
  if (!userRow || !verifyPassword(String(password), userRow.password_hash)) {
    return res.status(401).json({ error: "Invalid email or password" });
  }
  return res.json(buildAuthResponse(userRow));
});

router.post("/demo", (req, res) => {
  const { role } = req.body || {};
  if (!["admin", "faculty", "student"].includes(role)) {
    return res.status(400).json({ error: "Invalid demo role" });
  }
  const userRow = db.prepare("SELECT * FROM users WHERE role = ? LIMIT 1").get(role);
  if (!userRow) {
    return res.status(404).json({ error: "Demo account not found" });
  }
  return res.json(buildAuthResponse(userRow));
});

router.get("/me", requireAuth, (req, res) => {
  const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
  if (!userRow) {
    return res.status(404).json({ error: "User not found" });
  }
  return res.json(buildAuthResponse(userRow).user);
});

export default router;
