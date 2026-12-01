export function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export function integerId(value) {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

export function pagination(query) {
  const page = Math.max(1, Number.parseInt(query.page || "1", 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit || "10", 10) || 10))
  return { page, limit, offset: (page - 1) * limit }
}
