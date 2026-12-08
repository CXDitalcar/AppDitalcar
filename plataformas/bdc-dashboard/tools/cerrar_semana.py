#!/usr/bin/env python3
"""
Cierra la semana: copia las filas de data/latest.json a data/history.json.
Así el evolutivo "se va guardando": cada semana cerrada queda para siempre en history.json.

Uso (normalmente el lunes, cuando ya se cerró la semana anterior):
    python3 tools/cerrar_semana.py              # agrega a history.json y deja latest.json intacto
    python3 tools/cerrar_semana.py --vaciar     # además deja latest.json sin filas, listo para la semana nueva
    python3 tools/cerrar_semana.py --simular    # muestra qué haría, sin escribir nada

Si una fila ya existía en history.json (misma semana, local, marca y tipo), se reemplaza:
sirve para corregir una semana, no genera duplicados.
"""
import argparse
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
LATEST, HISTORY = RAIZ / "data" / "latest.json", RAIZ / "data" / "history.json"
clave = lambda r: (r["semana"], r["local"], r["marca"], r["tipo"])


def leer(ruta):
    return json.loads(ruta.read_text(encoding="utf-8"))


def escribir(ruta, doc):
    ruta.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--vaciar", action="store_true", help="deja latest.json sin filas")
    ap.add_argument("--simular", action="store_true", help="no escribe nada")
    args = ap.parse_args()

    latest, history = leer(LATEST), leer(HISTORY)
    nuevas = latest.get("registros", [])
    if not nuevas:
        print("latest.json no tiene filas: no hay nada que cerrar.")
        return

    existentes = {clave(r): r for r in history["registros"]}
    agregadas = sum(1 for r in nuevas if clave(r) not in existentes)
    reemplazadas = len(nuevas) - agregadas
    for r in nuevas:
        existentes[clave(r)] = r
    history["registros"] = sorted(existentes.values(), key=lambda r: (r["semana"], r["local"], r["marca"], r["tipo"]))

    semanas = sorted({r["semana"] for r in nuevas})
    print(f"Semana(s) {', '.join(semanas)}: {agregadas} filas agregadas, {reemplazadas} reemplazadas.")
    if args.simular:
        print("(simulación: no se escribió nada)")
        return

    escribir(HISTORY, history)
    if args.vaciar:
        latest["registros"] = []
        escribir(LATEST, latest)
        print("latest.json quedó vacío, listo para la semana nueva.")
    print(f"history.json ahora tiene {len(history['registros'])} filas.")


main()
