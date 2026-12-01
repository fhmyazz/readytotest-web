import { Router } from "express"
import { db } from "../db/database.js"
import { authRequired } from "../auth/auth.js"
import { integerId } from "../common/validation.js"

const router = Router()

router.get("/posts/:postId/comments", authRequired, (req, res) => {
  const postId = integerId(req.params.postId)
  if (!postId) return res.status(400).json({ success: false, error: "Invalid post id" })
  const post = db.prepare(`SELECT id, status, user_id AS userId FROM posts WHERE id = ?`).get(postId)
  if (!post) return res.status(404).json({ success: false, error: "Post not found" })
  if (post.status !== "published" && post.userId !== req.auth.sub && req.auth.role !== "admin") return res.status(403).json({ success: false, error: "You are not allowed to view comments for this draft" })
  const comments = db.prepare(`
    SELECT c.id, c.post_id AS postId, c.user_id AS userId, c.content,
           c.created_at AS createdAt, u.username AS author
    FROM comments c JOIN users u ON u.id = c.user_id
    WHERE c.post_id = ? ORDER BY c.created_at ASC, c.id ASC
  `).all(postId)
  return res.json({ success: true, data: { comments } })
})

router.post("/posts/:postId/comments", authRequired, (req, res) => {
  const postId = integerId(req.params.postId)
  if (!postId) return res.status(400).json({ success: false, error: "Invalid post id" })
  const content = String(req.body?.content || "").trim()
  if (!content) return res.status(400).json({ success: false, error: "Comment content is required" })
  if (content.length < 2 || content.length > 1000) return res.status(400).json({ success: false, error: "Comment must be 2-1000 characters" })
  const post = db.prepare(`SELECT id, status FROM posts WHERE id = ?`).get(postId)
  if (!post) return res.status(404).json({ success: false, error: "Post not found" })
  if (post.status !== "published") return res.status(400).json({ success: false, error: "Cannot comment on a draft" })
  const result = db.prepare(`INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)`).run(postId, req.auth.sub, content)
  const comment = db.prepare(`SELECT c.id, c.post_id AS postId, c.user_id AS userId, c.content, c.created_at AS createdAt, u.username AS author FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?`).get(result.lastInsertRowid)
  return res.status(201).json({ success: true, data: { comment } })
})

router.delete("/comments/:id", authRequired, (req, res) => {
  const id = integerId(req.params.id)
  if (!id) return res.status(400).json({ success: false, error: "Invalid comment id" })
  const comment = db.prepare(`SELECT id, user_id AS userId FROM comments WHERE id = ?`).get(id)
  if (!comment) return res.status(404).json({ success: false, error: "Comment not found" })
  if (comment.userId !== req.auth.sub && req.auth.role !== "admin") return res.status(403).json({ success: false, error: "You can only delete your own comments" })
  db.prepare(`DELETE FROM comments WHERE id = ?`).run(id)
  return res.json({ success: true, data: { message: "Comment deleted successfully" } })
})

export default router
