import { Router } from "express"
import { db } from "../db/database.js"
import { authRequired } from "../auth/auth.js"
import { integerId, pagination } from "../common/validation.js"

const router = Router()

function getPostById(id, viewerId = null) {
  return db.prepare(`
    SELECT p.id, p.user_id AS userId, p.title, p.content, p.status,
           p.created_at AS createdAt, p.updated_at AS updatedAt,
           u.username AS author,
           (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id) AS likeCount,
           EXISTS(SELECT 1 FROM likes myl WHERE myl.post_id = p.id AND myl.user_id = ?) AS likedByCurrentUser,
           (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS commentCount
    FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = ?
  `).get(viewerId, id)
}

function canSee(post, userId, role) {
  return post && (post.status === "published" || post.userId === userId || role === "admin")
}

router.get("/", authRequired, (req, res) => {
  const { page, limit, offset } = pagination(req.query)
  const q = String(req.query.q || "").trim()
  const status = req.query.status === "draft" || req.query.status === "published" ? req.query.status : null
  const sort = req.query.sort === "oldest" ? "ASC" : "DESC"

  const filters = []
  const params = []
  if (q) {
    filters.push(`(p.title LIKE ? OR p.content LIKE ? OR u.username LIKE ?)`)
    params.push(`%${q}%`, `%${q}%`, `%${q}%`)
  }
  if (status) {
    if (status === "draft") filters.push(`p.status = 'draft' AND (p.user_id = ? OR ? = 'admin')`)
    else filters.push(`p.status = 'published'`)
    if (status === "draft") params.push(req.auth.sub, req.auth.role)
  } else {
    filters.push(`(p.status = 'published' OR p.user_id = ? OR ? = 'admin')`)
    params.push(req.auth.sub, req.auth.role)
  }

  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : ""
  const total = db.prepare(`SELECT COUNT(*) AS count FROM posts p JOIN users u ON u.id = p.user_id ${where}`).get(...params).count
  const posts = db.prepare(`
    SELECT p.id, p.user_id AS userId, p.title, p.content, p.status,
           p.created_at AS createdAt, p.updated_at AS updatedAt, u.username AS author,
           (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id) AS likeCount,
           EXISTS(SELECT 1 FROM likes myl WHERE myl.post_id = p.id AND myl.user_id = ?) AS likedByCurrentUser,
           (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS commentCount
    FROM posts p JOIN users u ON u.id = p.user_id
    ${where}
    ORDER BY p.created_at ${sort}, p.id ${sort}
    LIMIT ? OFFSET ?
  `).all(req.auth.sub, ...params, limit, offset)

  return res.json({ success: true, data: { posts, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } } })
})

router.get("/:id", authRequired, (req, res) => {
  const id = integerId(req.params.id)
  if (!id) return res.status(400).json({ success: false, error: "Invalid post id" })
  const post = getPostById(id, req.auth.sub)
  if (!post) return res.status(404).json({ success: false, error: "Post not found" })
  if (!canSee(post, req.auth.sub, req.auth.role)) return res.status(403).json({ success: false, error: "You are not allowed to view this draft" })
  return res.json({ success: true, data: { post } })
})

router.post("/", authRequired, (req, res) => {
  const title = String(req.body?.title || "").trim()
  const content = String(req.body?.content || "").trim()
  const status = req.body?.status === "draft" ? "draft" : "published"
  if (!title || !content) return res.status(400).json({ success: false, error: "Title and content are required" })
  if (title.length < 5 || title.length > 120) return res.status(400).json({ success: false, error: "Title must be 5-120 characters" })
  if (content.length < 10 || content.length > 5000) return res.status(400).json({ success: false, error: "Content must be 10-5000 characters" })

  const result = db.prepare(`INSERT INTO posts (user_id, title, content, status) VALUES (?, ?, ?, ?)`).run(req.auth.sub, title, content, status)
  return res.status(201).json({ success: true, data: { post: getPostById(result.lastInsertRowid, req.auth.sub) } })
})

router.patch("/:id", authRequired, (req, res) => {
  const id = integerId(req.params.id)
  if (!id) return res.status(400).json({ success: false, error: "Invalid post id" })
  const post = getPostById(id, req.auth.sub)
  if (!post) return res.status(404).json({ success: false, error: "Post not found" })
  if (post.userId !== req.auth.sub && req.auth.role !== "admin") return res.status(403).json({ success: false, error: "You can only modify your own posts" })

  const fields = []
  const params = []
  if (req.body?.title !== undefined) {
    const title = String(req.body.title).trim()
    if (title.length < 5 || title.length > 120) return res.status(400).json({ success: false, error: "Title must be 5-120 characters" })
    fields.push("title = ?"); params.push(title)
  }
  if (req.body?.content !== undefined) {
    const content = String(req.body.content).trim()
    if (content.length < 10 || content.length > 5000) return res.status(400).json({ success: false, error: "Content must be 10-5000 characters" })
    fields.push("content = ?"); params.push(content)
  }
  if (req.body?.status !== undefined) {
    if (!["draft", "published"].includes(req.body.status)) return res.status(400).json({ success: false, error: "Status must be draft or published" })
    fields.push("status = ?"); params.push(req.body.status)
  }
  if (!fields.length) return res.status(400).json({ success: false, error: "At least one field is required" })
  fields.push("updated_at = CURRENT_TIMESTAMP")
  db.prepare(`UPDATE posts SET ${fields.join(", ")} WHERE id = ?`).run(...params, id)
  return res.json({ success: true, data: { post: getPostById(id, req.auth.sub) } })
})

router.delete("/:id", authRequired, (req, res) => {
  const id = integerId(req.params.id)
  if (!id) return res.status(400).json({ success: false, error: "Invalid post id" })
  const post = getPostById(id, req.auth.sub)
  if (!post) return res.status(404).json({ success: false, error: "Post not found" })
  if (post.userId !== req.auth.sub && req.auth.role !== "admin") return res.status(403).json({ success: false, error: "You can only delete your own posts" })
  db.prepare(`DELETE FROM posts WHERE id = ?`).run(id)
  return res.json({ success: true, data: { message: "Post deleted successfully" } })
})

router.post("/:id/likes", authRequired, (req, res) => {
  const id = integerId(req.params.id)
  if (!id) return res.status(400).json({ success: false, error: "Invalid post id" })
  const post = db.prepare(`SELECT id, status FROM posts WHERE id = ?`).get(id)
  if (!post) return res.status(404).json({ success: false, error: "Post not found" })
  if (post.status !== "published") return res.status(400).json({ success: false, error: "Draft posts cannot be liked" })
  try {
    db.prepare(`INSERT INTO likes (user_id, post_id) VALUES (?, ?)`).run(req.auth.sub, id)
  } catch (error) {
    if (String(error.message).includes("UNIQUE")) return res.status(409).json({ success: false, error: "You already liked this post" })
    throw error
  }
  const count = db.prepare(`SELECT COUNT(*) AS count FROM likes WHERE post_id = ?`).get(id).count
  return res.status(201).json({ success: true, data: { liked: true, likeCount: count } })
})

router.delete("/:id/likes", authRequired, (req, res) => {
  const id = integerId(req.params.id)
  if (!id) return res.status(400).json({ success: false, error: "Invalid post id" })
  const result = db.prepare(`DELETE FROM likes WHERE user_id = ? AND post_id = ?`).run(req.auth.sub, id)
  if (!result.changes) return res.status(404).json({ success: false, error: "Like not found" })
  const count = db.prepare(`SELECT COUNT(*) AS count FROM likes WHERE post_id = ?`).get(id).count
  return res.json({ success: true, data: { liked: false, likeCount: count } })
})

export { getPostById }
export default router
