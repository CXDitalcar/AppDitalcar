// Inicio para todos los perfiles que no son Experiencia/PM: solo "Tus tableros" y
// "Tus accesos". Cada tarjeta tiene valores por defecto; Experiencia puede cambiar
// nombre, descripción, enlace (por ejemplo, a una interfaz separada) o desactivarla,
// y agregar accesos a otros sistemas (Gestión › Datos › Accesos del inicio).
import type { UserScope } from "../types"
import { canAccessContabilidad } from "./contabilidadAccess"
import { isDitoAdminUser } from "./ditoAccess"
import roleGroupsData from "../data/roleGroups.json"

export type PortalSection = "TABLEROS" | "ACCESOS"
export type BadgeKey = "solicitudes" | "bandeja" | "academia" | "seguimiento" | "miLocal" | "frogmi" | "ruta"

export type PortalPermissions = {
  kpi: boolean
  miLocal: boolean
  solicitudes: boolean
  bandeja: boolean
  academia: boolean
  formularios: boolean
}

export type PortalCardDef = {
  id: string
  seccion: PortalSection
  nombre: string
  descripcion: string
  url: string
  icon: "kpi" | "ventas" | "seguimiento" | "frogmi" | "local" | "solicitudes" | "bandeja" | "academia" | "ruta" | "externo"
  badge?: BadgeKey
  /** Interfaz con link propio: se abre en otra pestaña aunque sea una ruta de la misma app. */
  newTab?: boolean
  visible: (user: UserScope, perms: PortalPermissions) => boolean
  /** Plataforma alojada en el NUC (/apps/...): el servidor exige sesión y estos grupos (o la lista configurada). */
  plataforma?: boolean
}

// Grupos de perfiles para limitar tarjetas. Se comparten con el servidor propio
// (api/server/plataformas.mjs), por eso viven en src/data/roleGroups.json.
// Un grupo puede incluir roles y/o áreas funcionales (por ejemplo, Call center).
export type RoleGroup = { id: string; label: string; roles: string[]; areas?: string[] }
export const ROLE_GROUPS: RoleGroup[] = roleGroupsData

const normalizeKey = (value?: string) => String(value || "").normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]/gi, "").toLowerCase()

export function roleGroupsFor(user: UserScope) {
  const area = normalizeKey(user.areaFunctional)
  return ROLE_GROUPS.filter((g) => g.roles.includes(user.role) || Boolean(area && g.areas?.some((a) => area.includes(a)))).map((g) => g.id)
}

const inGroups = (user: UserScope, grupos: string[]) => roleGroupsFor(user).some((g) => grupos.includes(g))

// Grupos por defecto de las plataformas del BDC (los mismos que usa el servidor propio).
export const BDC_GRUPOS = ["CALL_CENTER", "GERENCIAS"]
// Seguimiento Comercial (plataforma de Innovación): solo quienes la usan hoy, según su traspaso:
// jefes de local, gerencias y jefaturas de marca. Se ajusta en Gestión › Datos › Accesos del inicio.
export const SEGUIMIENTO_COMERCIAL_GRUPOS = ["JEFATURAS", "GERENCIAS"]

const notJunior = (user: UserScope) => user.role !== "ASISTENTE_JUNIOR"

export const DEFAULT_CARDS: PortalCardDef[] = [
  // ---------- Tableros ----------
  { id: "ventas", seccion: "TABLEROS", nombre: "Mis ventas", descripcion: "Dónde va cada NV: VIN, llegada, recepción, factura y entrega.", url: "/ventas", icon: "ventas", visible: () => true },
  { id: "seguimiento", seccion: "TABLEROS", nombre: "Seguimiento de clientes", descripcion: "Cómo avanzan tus clientes en cada etapa, entregas y reclamos.", url: "/seguimiento", icon: "seguimiento", badge: "seguimiento", visible: notJunior },
  { id: "kpi", seccion: "TABLEROS", nombre: "KPI comercial", descripcion: "Ventas, facturación y cumplimiento de la meta.", url: "/kpi", icon: "kpi", visible: (_u, p) => p.kpi },
  { id: "frogmi", seccion: "TABLEROS", nombre: "Frogmi", descripcion: "Formularios de tu local por VIN y cumplimiento del corte.", url: "/frogmi", icon: "frogmi", badge: "frogmi", visible: (u) => u.role === "ASISTENTE_JUNIOR" || u.role === "JEFATURA_LOCAL" },
  { id: "mi-local", seccion: "TABLEROS", nombre: "Mi local", descripcion: "Resultados de la Ruta y la Auditoría de tu sucursal.", url: "/mi-local", icon: "local", badge: "miLocal", visible: (_u, p) => p.miLocal },
  // ---------- Accesos ----------
  { id: "solicitudes", seccion: "ACCESOS", nombre: "Solicitudes", descripcion: "Pide lo que necesitas y revisa en qué va cada solicitud.", url: "/showroom", newTab: true, icon: "solicitudes", badge: "solicitudes", visible: (_u, p) => p.solicitudes },
  { id: "bandeja", seccion: "ACCESOS", nombre: "Por revisar", descripcion: "Solicitudes que esperan tu aprobación o tu gestión.", url: "/aprobaciones", icon: "bandeja", badge: "bandeja", visible: (_u, p) => p.bandeja },
  { id: "academia", seccion: "ACCESOS", nombre: "Academia", descripcion: "Cursos, modelo CONSULTA, playbooks y material de consulta.", url: "/academia-ditalcar", newTab: true, icon: "academia", badge: "academia", visible: (_u, p) => p.academia },
  { id: "contabilidad", seccion: "ACCESOS", nombre: "Contabilidad", descripcion: "Listas de precio de marca, bonos por cobrar y seguimiento de notas de venta.", url: "/contabilidad", newTab: true, icon: "bandeja", visible: (u) => canAccessContabilidad(u) },
  { id: "dito-admin", seccion: "ACCESOS", nombre: "Administración de DITO", descripcion: "Interruptor de la Ruta, respaldo y vaciado, evolutivos anteriores (solo administradores).", url: "/dito-admin", icon: "externo", visible: (u) => isDitoAdminUser(u) },
  { id: "ruta", seccion: "ACCESOS", nombre: "Ruta de Experiencia", descripcion: "Formulario semanal de la sucursal y auditorías.", url: "/formularios", icon: "ruta", badge: "ruta", visible: (_u, p) => p.formularios },
  { id: "seguimiento-comercial", seccion: "ACCESOS", nombre: "Seguimiento Comercial", descripcion: "Ventas, créditos, seguros, tasaciones y leads por local.", url: "https://lolivares284.github.io/seguimiento-comercial/", icon: "externo", visible: (u) => inGroups(u, SEGUIMIENTO_COMERCIAL_GRUPOS) },
  // ---------- Piloto BDC ----------
  // Call center: plataforma externa (otro dueño). Sin enlace no se muestra: Experiencia lo ingresa en el editor.
  { id: "call-center", seccion: "ACCESOS", nombre: "Call center BDC", descripcion: "Gestión de leads del piloto BDC: asignación, contacto y ventas.", url: "", icon: "externo", visible: (u) => inGroups(u, BDC_GRUPOS) },
  { id: "guias-bdc", seccion: "ACCESOS", nombre: "Guías de llamada BDC", descripcion: "Mensajes aprobados y guías de llamada del piloto (una sola versión para todo el equipo).", url: "/apps/guias-bdc/", newTab: true, plataforma: true, icon: "externo", visible: (u) => inGroups(u, BDC_GRUPOS) },
  { id: "bdc-dashboard", seccion: "TABLEROS", nombre: "Embudo BDC", descripcion: "Leads, contactos, citas y ventas del piloto BDC por semana, local y marca.", url: "/apps/bdc-dashboard/", newTab: true, plataforma: true, icon: "kpi", visible: (u) => inGroups(u, BDC_GRUPOS) },
]

export type PortalOverride = {
  id: string
  seccion: PortalSection
  nombre?: string
  descripcion?: string
  url?: string
  activo?: boolean
  custom?: boolean
  /** Grupos de perfiles que ven la tarjeta. Vacío = regla por defecto (o todos, si es un acceso nuevo). */
  grupos?: string[]
  /** Personas (correo) que ven la tarjeta además de los grupos marcados. */
  correos?: string[]
}

export type PortalCard = Omit<PortalCardDef, "visible"> & { external: boolean }

export async function getPortalConfig(): Promise<{ items: PortalOverride[]; updatedAt?: string }> {
  try {
    const response = await fetch("/api/portal/accesos", { credentials: "include" })
    if (!response.ok) return { items: [] }
    return await response.json()
  } catch {
    return { items: [] }
  }
}

export async function savePortalConfig(items: PortalOverride[]) {
  const response = await fetch("/api/portal/accesos", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload?.message || `Error ${response.status}`)
  return payload as { items: PortalOverride[]; message: string }
}

export const isExternalUrl = (url: string) => /^https?:\/\//i.test(url)


// Lista explícita (grupos o personas) configurada por Experiencia.
function allowedByList(user: UserScope, o?: PortalOverride): boolean | null {
  const grupos = o?.grupos || []
  const correos = (o?.correos || []).map((c) => c.toLowerCase())
  if (!grupos.length && !correos.length) return null
  return inGroups(user, grupos) || correos.includes(String(user.email || "").toLowerCase())
}

// Plataformas alojadas en el NUC (/apps/...). En Azure esta ruta no existe y la lista queda vacía,
// así esas tarjetas solo aparecen cuando DitalApp corre en el servidor propio.
export async function getPlataformasNuc(): Promise<string[]> {
  try {
    const response = await fetch("/api/servidor-propio", { credentials: "include" })
    if (!response.ok) return []
    const data = await response.json()
    return Array.isArray(data?.plataformas) ? data.plataformas.map(String) : []
  } catch {
    return []
  }
}

export function resolvePortalCards(user: UserScope, perms: PortalPermissions, overrides: PortalOverride[], plataformas: string[] = []): PortalCard[] {
  const byId = new Map(overrides.map((o) => [o.id, o]))
  const groups = roleGroupsFor(user)
  const cards: PortalCard[] = []
  for (const def of DEFAULT_CARDS) {
    const o = byId.get(def.id)
    if (o?.activo === false) continue
    const url = o?.url || def.url
    if (!url) continue
    if (def.plataforma && !plataformas.includes(def.id)) continue
    // Enlaces a otros sistemas y plataformas del NUC: la lista configurada reemplaza la regla por defecto.
    // Pantallas internas de DitalApp: la lista solo puede restringir (sus permisos los decide la API).
    const listed = allowedByList(user, o)
    const opensElsewhere = isExternalUrl(url) || Boolean(def.plataforma)
    const visible = listed === null ? def.visible(user, perms) : opensElsewhere ? listed : listed && def.visible(user, perms)
    if (!visible) continue
    const { visible: _visible, ...rest } = def
    cards.push({ ...rest, nombre: o?.nombre || def.nombre, descripcion: o?.descripcion || def.descripcion, url, external: isExternalUrl(url) || Boolean(def.newTab) })
  }
  for (const o of overrides.filter((item) => item.custom && item.activo !== false && item.url)) {
    if (allowedByList(user, o) === false) continue
    cards.push({ id: o.id, seccion: o.seccion, nombre: o.nombre || "Acceso", descripcion: o.descripcion || "", url: o.url!, icon: "externo", external: isExternalUrl(o.url!) })
  }
  return cards
}
