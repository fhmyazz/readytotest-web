import express from "express"
import cors from "cors"
import helmet from "helmet"
import path from "node:path"
import { fileURLToPath } from "node:url"
import authRoutes from "./auth/routes.js"
import postRoutes from "./posts/routes.js"
import commentRoutes from "./comments/routes.js"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
app.use(helmet({ contentSecurityPolicy: false }))
app.use(cors())
app.use(express.json({ limit: "1mb" }))
app.use(express.urlencoded({ extended: true }))

app.get("/api/health", (req, res) => res.json({ success: true, data: { status: "ok" } }))
app.use("/api/auth", authRoutes)
app.use("/api/posts", postRoutes)
app.use("/api", commentRoutes)

app.use(express.static(path.join(__dirname, "../public")))
app.get(/^(?!\/api(?:\/|$)).*/, (req, res, next) => {
  if (req.path.startsWith("/api/")) return next()
  return res.sendFile(path.join(__dirname, "../public/index.html"))
})

app.use((req, res) => res.status(404).json({ success: false, error: "Resource not found" }))

app.use((err, req, res, next) => {
  console.error(err)
  if (res.headersSent) return next(err)
  return res.status(500).json({ success: false, error: "Internal server error" })
})

export default app
