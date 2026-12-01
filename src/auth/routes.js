import { Router } from "express"
import { authRequired, authenticate, createUser, sanitizeUser, signToken, revokeToken } from "./auth.js"
import { db } from "../db/database.js"
import { isEmail } from "../common/validation.js"

const router = Router()

router.post("/register", (req, res) => {
  const username = String(req.body?.username || "").trim()
  const email = String(req.body?.email || "").trim()
  const password = String(req.body?.password || "")

  if (!username || !email || !password) return res.status(400).json({ success: false, error: "Username, email and password are required" })
  if (username.length < 3 || username.length > 30) return res.status(400).json({ success: false, error: "Username must be 3-30 characters" })
  if (!isEmail(email)) return res.status(400).json({ success: false, error: "Invalid email address" })
  if (password.length < 6) return res.status(400).json({ success: false, error: "Password must be at least 6 characters" })

  try {
    const user = createUser({ username, email, password })
    return res.status(201).json({ success: true, data: { user: sanitizeUser(user), token: signToken(user) } })
  } catch (error) {
    if (String(error.message).includes("users.username")) return res.status(409).json({ success: false, error: "Username already exists" })
    if (String(error.message).includes("users.email")) return res.status(409).json({ success: false, error: "Email already exists" })
    throw error
  }
})

router.post("/login", (req, res) => {
  const username = String(req.body?.username || "").trim()
  const password = String(req.body?.password || "")
  if (!username || !password) return res.status(400).json({ success: false, error: "Username and password are required" })

  const user = authenticate(username, password)
  if (!user) return res.status(401).json({ success: false, error: "Invalid username or password" })
  return res.json({ success: true, data: { user: sanitizeUser(user), token: signToken(user) } })
})

router.get("/me", authRequired, (req, res) => {
  const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.auth.sub)
  if (!user) return res.status(401).json({ success: false, error: "User account no longer exists" })
  return res.json({ success: true, data: { user: sanitizeUser(user) } })
})

router.post("/logout", authRequired, (req, res) => {
  revokeToken(req.token)
  return res.json({ success: true, data: { message: "Logout successful" } })
})

export default router
