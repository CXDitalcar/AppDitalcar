#!/usr/bin/env python3
"""
Genera datos de EJEMPLO para probar el dashboard (data/history.json y data/latest.json).
Los números son inventados pero respetan la lógica del embudo y el formato real.
El PM reemplaza estos archivos con datos reales de Pilot; ver DATA_CONTRACT.md.

Uso:  python3 tools/generar_datos_ejemplo.py
"""
import json
import random
from datetime import date, datetime, timedelta
from pathlib import Path

random.seed(2611)  # resultados repetibles
RAIZ = Path(__file__).resolve().parent.parent

# Locales y marcas de ejemplo. Los dos primeros son los del piloto (plan BDC).
LOCALES = [
    ("Astara Costanera",        "piloto",  ["Chery", "Renault"]),
    ("Astara Vespucio",         "piloto",  ["Chery", "Renault"]),
    ("Control 1 (ejemplo)",     "control", ["Chery", "Renault"]),
    ("Control 2 (ejemplo)",     "control", ["Chery", "Renault"]),
    ("Sucursal Norte (ejemplo)", "resto",  ["Peugeot", "Jeep", "Fiat"]),
    ("Sucursal Sur (ejemplo)",   "resto",  ["Mitsubishi", "Nissan", "Citroën"]),
]

# Tasas base por tipo: contacto, cita (sobre leads), asistencia, cierre.
# Calzan con la línea base del plan: ~2,5% nuevos y ~5% seminuevos.
BASE = {
    "nuevo":     dict(leads=34, contacto=0.62, cita=0.135, asistencia=0.50, cierre=0.37),
    "seminuevo": dict(leads=17, contacto=0.66, cita=0.21, asistencia=0.55, cierre=0.42),
}


def binomial(n, p):
    p = max(0.0, min(1.0, p))
    return sum(random.random() < p for _ in range(n))


def registro(semana, local, grupo, marca, tipo, semana_idx, escala=1.0):
    b = BASE[tipo]
    deriva = 1 + 0.012 * semana_idx            # leve mejora semana a semana
    ruido = lambda: random.uniform(0.93, 1.07)  # variación natural
    leads = max(1, round(b["leads"] * random.uniform(0.7, 1.3) * escala))
    p_cont = min(0.95, b["contacto"] * deriva * ruido())
    p_cita = min(0.60, b["cita"] * deriva * ruido())
    p_asis = min(0.95, b["asistencia"] * ruido())
    p_cier = min(0.95, b["cierre"] * ruido())

    contactados = binomial(leads, p_cont)
    citas = binomial(contactados, min(1.0, p_cita / p_cont))
    asistencias = binomial(citas, p_asis)
    ventas = binomial(asistencias, p_cier)
    return dict(
        semana=semana.isoformat(), local=local, marca=marca, tipo=tipo, grupo=grupo,
        leads=leads, contactados=contactados, citas=citas,
        asistencias=asistencias, ventas=ventas,
    )


def generar(semanas, escala=1.0, offset=0):
    out = []
    for i, semana in enumerate(semanas):
        for local, grupo, marcas in LOCALES:
            for marca in marcas:
                for tipo in ("nuevo", "seminuevo"):
                    out.append(registro(semana, local, grupo, marca, tipo, i + offset, escala))
    return out


# 12 semanas cerradas (línea base de ~3 meses) + la semana en curso, parcial.
lunes_actual = date(2026, 11, 23)
cerradas = [lunes_actual - timedelta(weeks=n) for n in range(12, 0, -1)]
corte = datetime(2026, 11, 23, 11, 0)

history = {
    "meta": {
        "descripcion": "Semanas cerradas. Una fila por semana de ingreso del lead, local, marca y tipo.",
        "fuente": "Datos de ejemplo (reemplazar por Pilot)",
        "es_ejemplo": True,
    },
    "registros": generar(cerradas),
}
latest = {
    "meta": {
        "descripcion": "Semana en curso, acumulada hasta el corte. Se sobrescribe en cada actualización.",
        "fuente": "Datos de ejemplo (reemplazar por Pilot)",
        "es_ejemplo": True,
        "actualizado": corte.isoformat(timespec="minutes"),
    },
    "registros": generar([lunes_actual], escala=0.22, offset=12),
}

(RAIZ / "data" / "history.json").write_text(json.dumps(history, ensure_ascii=False, indent=1), encoding="utf-8")
(RAIZ / "data" / "latest.json").write_text(json.dumps(latest, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"history.json: {len(history['registros'])} filas · latest.json: {len(latest['registros'])} filas")
