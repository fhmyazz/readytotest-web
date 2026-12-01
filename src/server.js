import app from "./app.js"
import { db } from "./db/database.js"
import { seedDatabase } from "./seed.js"

seedDatabase()

const PORT = Number(process.env.PORT || 3000)
const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Testing Playground is running at http://localhost:${PORT}`)
})

function shutdown(signal) {
  console.log(`${signal} received. Shutting down...`)
  server.close(() => {
    db.close()
    process.exit(0)
  })
}

process.on("SIGINT", () => shutdown("SIGINT"))
process.on("SIGTERM", () => shutdown("SIGTERM"))
