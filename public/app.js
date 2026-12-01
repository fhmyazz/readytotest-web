const storage = {
  get(key) { return localStorage.getItem(key) || sessionStorage.getItem(key) },
  set(key, value, persistent = true) { (persistent ? localStorage : sessionStorage).setItem(key, value) },
  remove(key) { localStorage.removeItem(key); sessionStorage.removeItem(key) }
}

export const auth = {
  token: () => storage.get("token"),
  user: () => { try { return JSON.parse(storage.get("user") || "null") } catch { return null } },
  clear: () => { storage.remove("token"); storage.remove("user") },
  save(result, persistent) { storage.set("token", result.token, persistent); storage.set("user", JSON.stringify(result.user), persistent) }
}

export async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) }
  if (options.body !== undefined) headers["Content-Type"] = "application/json"
  if (auth.token()) headers.Authorization = `Bearer ${auth.token()}`

  const response = await fetch(`/api${path}`, { ...options, headers, body: options.body === undefined ? undefined : JSON.stringify(options.body) })
  const text = await response.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = { success: false, error: text || "Unexpected response" } }

  if (response.status === 401 && !path.startsWith("/auth/")) {
    auth.clear()
    window.location.href = "/login.html"
  }
  return { response, data }
}

export function requireAuth() {
  if (!auth.token()) { window.location.href = "/login.html"; return false }
  return true
}

export function logout() {
  if (auth.token()) api("/auth/logout", { method: "POST" }).catch(() => {})
  auth.clear()
  window.location.href = "/login.html"
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]))
}

export function formatDate(value) { return new Date(value).toLocaleString() }
export function showMessage(id, message, type = "error") {
  const el = document.getElementById(id); if (!el) return
  el.textContent = message; el.className = `alert ${type === "error" ? "alert-error" : "alert-success"}`
}
export function clearMessage(id) { const el = document.getElementById(id); if (el) el.className = "hidden" }
