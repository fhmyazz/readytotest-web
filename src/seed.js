import bcrypt from "bcryptjs"
import { db } from "./db/database.js"

export function seedDatabase() {
  const userCount = db.prepare(`SELECT COUNT(*) AS count FROM users`).get().count
  if (userCount > 0) return

  const insertUser = db.prepare(`INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)`)
  const insertPost = db.prepare(`INSERT INTO posts (user_id, title, content, status, created_at, updated_at) VALUES (?, ?, ?, ?, datetime('now', ?), datetime('now', ?))`)

  const seed = db.transaction(() => {
    const admin = insertUser.run("admin", "admin@example.com", bcrypt.hashSync("Admin123!", 10), "admin")
    const alice = insertUser.run("alice", "alice@example.com", bcrypt.hashSync("Password123!", 10), "user")
    const bob = insertUser.run("bob", "bob@example.com", bcrypt.hashSync("Password123!", 10), "user")

    const welcome = insertPost.run(admin.lastInsertRowid, "Welcome to Testing Playground", "This is the first published post. Use it to practice UI and API testing.", "published", "-3 days", "-3 days")
    insertPost.run(alice.lastInsertRowid, "Alice's QA Notes", "A sample post owned by Alice. Other users can view it but cannot edit or delete it.", "published", "-2 days", "-2 days")
    insertPost.run(bob.lastInsertRowid, "Bob's Draft", "This draft is visible only to Bob and admins until it is published.", "draft", "-1 day", "-1 day")
    insertPost.run(alice.lastInsertRowid, "API Testing Ideas", "Try validation, authentication, authorization, pagination, sorting, search, likes and comments against this app.", "published", "-12 hours", "-12 hours")

    db.prepare(`INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?), (?, ?, ?)`).run(welcome.lastInsertRowid, alice.lastInsertRowid, "Great starting point for API testing.", welcome.lastInsertRowid, bob.lastInsertRowid, "I can use this to practice negative cases too.")
    db.prepare(`INSERT INTO likes (user_id, post_id) VALUES (?, ?), (?, ?)`).run(alice.lastInsertRowid, welcome.lastInsertRowid, bob.lastInsertRowid, welcome.lastInsertRowid)
  })

  seed()
  console.log("Database initialized with sample users and posts")
}
