// Plataformas alojadas en el NUC bajo /apps/<id>/ (solo servidor propio).
// - Solo abren con sesión de DitalApp y si el usuario cumple el acceso de su tarjeta del portal
//   (grupos o personas configurados en Gestión › Datos › Accesos del inicio; si no hay, los grupos por defecto).
// - Archivos: primero datos/plataformas/<id>/ (lo que actualiza un proceso, p. ej. desde la SQL madre) y luego plataformas/<id>/ del repo.
// - Datos compartidos: /apps/<id>/api/datos/<clave> (GET lo leen todos los con acceso; POST solo editores).
import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { fileURLToPath } from "node:url"
import { TableClient } from "./shim/data-tables.mjs"

const here = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(here, "..", "..")
const APPS_DIR = path.resolve(process.env.DITO_APPS_DIR || path.join(REPO, "plataformas"))
const OVERLAY_DIR = path.join(path.resolve(process.env.DITO_DATA_DIR || path.join(REPO, "datos")), "plataformas")
const ROLE_GROUPS = JSON.parse(fs.readFileSync(path.join(REPO, "src", "data", "roleGroups.json"), "utf8"))
// Igual que EXPERIENCE_ACCESS_ROLES en api/src/index.js: ven y editan todo.
const ACCESO_TOTAL = ["EXPERIENCIA_CLIENTES", "PROJECT_MANAGER"]
// Editores adicionales (correos separados por coma) para los datos compartidos de las plataformas.
const EDITORES = String(process.env.PLATAFORMAS_EDITORES || "").split(/[\s,;]+/).map((c) => c.trim().toLowerCase()).filter(Boolean)

// Registro de plataformas. "card" = id de la tarjeta en src/services/portalAccess.ts; "grupos" = regla por defecto (misma que allí).
export const PLATAFORMAS = {
  "guias-bdc": { card: "guias-bdc", grupos: ["CALL_CENTER", "GERENCIAS"] },
  "bdc-dashboard": { card: "bdc-dashboard", grupos: ["CALL_CENTER", "GERENCIAS"] },
}

const store = new TableClient("DitoPlataformas")
await store.createTable()

const normalizeKey = (v) => String(v || "").normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]/gi, "").toLowerCase()
function groupsFor(user) {
  const area = normalizeKey(user.areaFunctional)
  return ROLE_GROUPS.filter((g) => g.roles.includes(user.role) || (area && (g.areas || []).some((a) => area.includes(a)))).map((g) => g.id)
}

function decide(user, item, plat) {
  if (ACCESO_TOTAL.includes(user.role)) return true
  if (item?.activo === false) return false
  const grupos = item?.grupos || []
  const correos = (item?.correos || []).map((c) => String(c).toLowerCase())
  const mine = groupsFor(user)
  if (grupos.length || correos.length) return mine.some((g) => grupos.includes(g)) || correos.includes(String(user.email || "").toLowerCase())
  return mine.some((g) => plat.grupos.includes(g))
}

// Caché de 60 s por sesión y plataforma: cada archivo (css, js, json) no vuelve a consultar el perfil.
const cache = new Map()
async function access(req, id, plat, callRoute) {
  const cookie = String(req.headers.cookie || "")
  const key = crypto.createHash("sha256").update(cookie + "|" + id).digest("hex")
  const hit = cache.get(key)
  if (hit && hit.exp > Date.now()) return hit
  const me = await callRoute("GET", "/api/auth/me", cookie)
  let result = { user: null, ok: false }
  if (me.status === 200 && me.body?.user) {
    const user = me.body.user
    const cfg = await callRoute("GET", "/api/portal/accesos", cookie)
    const item = (cfg.body?.items || []).find((x) => x.id === plat.card)
    result = { user, ok: decide(user, item, plat) }
  }
  result.exp = Date.now() + 60_000
  if (cache.size > 2000) cache.clear()
  cache.set(key, result)
  return result
}

const canEdit = (user) => ACCESO_TOTAL.includes(user.role) || EDITORES.includes(String(user.email || "").toLowerCase())

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }).end(JSON.stringify(data))
}

async function readBody(req, max) {
  const chunks = []; let size = 0
  for await (const c of req) { size += c.length; if (size > max) throw Object.assign(new Error("Demasiado grande"), { statusCode: 413 }); chunks.push(c) }
  return Buffer.concat(chunks).toString("utf8")
}

// Documentación y scripts de la plataforma viven junto a ella pero no se publican.
const NO_PUBLICAR = /(^|\/)(tools|\.[^/]*)(\/|$)|\.(py|md|ps1|bat|sh)$/i

function resolveFile(id, rel) {
  if (NO_PUBLICAR.test(rel)) return null
  for (const base of [path.join(OVERLAY_DIR, id), path.join(APPS_DIR, id)]) {
    let file = path.resolve(base, "." + rel)
    if (file !== base && !file.startsWith(base + path.sep)) return null
    try {
      if (fs.statSync(file).isDirectory()) file = path.join(file, "index.html")
      if (fs.statSync(file).isFile()) return file
    } catch { /* probar la siguiente carpeta */ }
  }
  return null
}

// Devuelve true si atendió la solicitud.
export async function handlePlataforma(req, res, url, { callRoute, mime }) {
  const m = /^\/apps\/([a-z0-9-]+)(\/.*)?$/.exec(url.pathname)
  if (!m) return false
  const [, id, rest] = m
  const plat = PLATAFORMAS[id]
  if (!plat) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Plataforma no encontrada"); return true }
  if (!rest) { res.writeHead(302, { Location: `/apps/${id}/` }).end(); return true }
  const isApi = rest.startsWith("/api/")

  const { user, ok } = await access(req, id, plat, callRoute)
  if (!user) {
    if (isApi) sendJson(res, 401, { message: "Sesión no válida." })
    else res.writeHead(302, { Location: "/" }).end() // inicia sesión en DitalApp y vuelve desde el portal
    return true
  }
  if (!ok) {
    if (isApi) sendJson(res, 403, { message: "No tienes acceso a esta plataforma." })
    else res.writeHead(403, { "Content-Type": "text/html; charset=utf-8" }).end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Sin acceso</title><body style="font-family:sans-serif;padding:2rem"><h1>No tienes acceso a esta plataforma</h1><p>Si lo necesitas, pídelo a Experiencia de Clientes.</p><p><a href="/">Volver a DitalApp</a></p>`)
    return true
  }

  if (isApi) {
    if (rest === "/api/yo" && req.method === "GET") { sendJson(res, 200, { email: user.email, nombre: user.name, puedeEditar: canEdit(user) }); return true }
    const d = /^\/api\/datos\/([a-z0-9-]{1,60})$/.exec(rest)
    if (!d) { sendJson(res, 404, { message: "No encontrado." }); return true }
    const clave = d[1]
    if (req.method === "GET") {
      try {
        const e = await store.getEntity(id, clave)
        sendJson(res, 200, { valor: JSON.parse(e.valor), actualizado: e.actualizado, por: e.por })
      } catch (error) {
        if (error?.statusCode === 404) sendJson(res, 200, { valor: null })
        else throw error
      }
      return true
    }
    if (req.method === "POST" || req.method === "PUT") {
      if (!canEdit(user)) { sendJson(res, 403, { message: "Solo los editores pueden guardar cambios." }); return true }
      let data
      try { data = JSON.parse(await readBody(req, 2 * 1048576)) } catch (error) {
        sendJson(res, error?.statusCode === 413 ? 413 : 400, { message: error?.statusCode === 413 ? "El contenido supera 2 MB." : "JSON no válido." }); return true
      }
      const actualizado = new Date().toISOString()
      await store.upsertEntity({ partitionKey: id, rowKey: clave, valor: JSON.stringify(data?.valor ?? null), actualizado, por: user.email }, "Replace")
      sendJson(res, 200, { ok: true, actualizado, por: user.email })
      return true
    }
    if (req.method === "DELETE") {
      if (!canEdit(user)) { sendJson(res, 403, { message: "Solo los editores pueden borrar." }); return true }
      await store.deleteEntity(id, clave)
      sendJson(res, 200, { ok: true })
      return true
    }
    sendJson(res, 405, { message: "Método no permitido." })
    return true
  }

  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405).end(); return true }
  let rel
  try { rel = decodeURIComponent(rest) } catch { rel = "/" }
  const file = resolveFile(id, rel)
  if (!file) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("No encontrado"); return true }
  res.writeHead(200, { "Content-Type": mime[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "private, no-cache" })
  if (req.method === "HEAD") res.end(); else fs.createReadStream(file).pipe(res)
  return true
}
