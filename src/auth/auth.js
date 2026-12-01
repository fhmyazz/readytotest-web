import bcrypt from "bcryptjs"
import jwt from "jsonwebtoken"
import { db } from "../db/database.js"

const JWT_SECRET = process.env.JWT_SECRET || "local-development-secret-change-me"
const TOKEN_TTL = "2h"
const revokedTokens = new Set()

export function sanitizeUser(user) {
  return { id: user.id, username: user.username, email: user.email, role: user.role, createdAt: user.created_at }
}

export function createUser({ username, email, password, role = "user" }) {
  const hash = bcrypt.hashSync(password, 10)
  const result = db.prepare(`INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)`).run(username.trim(), email.trim().toLowerCase(), hash, role)
  return db.prepare(`SELECT * FROM users WHERE id = ?`).get(result.lastInsertRowid)
}

export function authenticate(username, password) {
  const user = db.prepare(`SELECT * FROM users WHERE username = ? COLLATE NOCASE`).get(username.trim())
  if (!user || !bcrypt.compareSync(password, user.password_hash)) return null
  return user
}

export function revokeToken(token) { revokedTokens.add(token) }

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, username: user.username }, JWT_SECRET, { expiresIn: TOKEN_TTL })
}

export function authRequired(req, res, next) {
  const header = req.get("authorization") || ""
  if (!header.startsWith("Bearer ")) return res.status(401).json({ success: false, error: "Authorization token is required" })
  try {
    const token = header.slice(7)
    if (revokedTokens.has(token)) return res.status(401).json({ success: false, error: "Token has been revoked" })
    req.auth = jwt.verify(token, JWT_SECRET)
    req.token = token
    next()
  } catch {
    return res.status(401).json({ success: false, error: "Invalid or expired token" })
  }
}
