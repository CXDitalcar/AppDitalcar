#!/usr/bin/env python3
"""
Valida data/latest.json y data/history.json contra DATA_CONTRACT.md.
Úsalo antes de publicar datos nuevos:   python3 tools/validar_datos.py

Termina con código 1 si hay ERRORES (el dashboard podría fallar o mostrar mal).
Las ADVERTENCIAS son cosas raras que conviene revisar, pero no rompen nada.
"""
import json
import sys
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
CAMPOS_TEXTO = ("semana", "local", "marca", "tipo", "grupo")
CAMPOS_NUM = ("leads", "contactados", "citas", "asistencias", "ventas")
TIPOS = {"nuevo", "seminuevo"}

errores, avisos = [], []


def cargar(nombre):
    ruta = RAIZ / "data" / nombre
    try:
        return json.loads(ruta.read_text(encoding="utf-8"))
    except FileNotFoundError:
        errores.append(f"{nombre}: no existe")
    except json.JSONDecodeError as e:
        errores.append(f"{nombre}: JSON inválido ({e})")
    return None


def normalizar(m):
    import unicodedata
    k = "".join(c for c in unicodedata.normalize("NFD", m) if unicodedata.category(c) != "Mn")
    return "".join(k.lower().split()).replace("-", "").replace("_", "").replace(".", "")


def revisar(nombre, doc, marcas_conocidas):
    if doc is None:
        return []
    regs = doc.get("registros")
    if not isinstance(regs, list):
        errores.append(f"{nombre}: falta la lista 'registros'")
        return []
    vistos = set()
    for i, r in enumerate(regs, 1):
        donde = f"{nombre} fila {i}"
        faltan = [c for c in CAMPOS_TEXTO + CAMPOS_NUM if c not in r]
        if faltan:
            errores.append(f"{donde}: faltan campos {faltan}")
            continue
        try:
            d = date.fromisoformat(r["semana"])
            if d.weekday() != 0:
                errores.append(f"{donde}: 'semana' {r['semana']} no es lunes")
        except ValueError:
            errores.append(f"{donde}: 'semana' debe ser AAAA-MM-DD")
        if r["tipo"] not in TIPOS:
            errores.append(f"{donde}: 'tipo' debe ser 'nuevo' o 'seminuevo' (llegó '{r['tipo']}')")
        for c in CAMPOS_NUM:
            if not isinstance(r[c], int) or isinstance(r[c], bool) or r[c] < 0:
                errores.append(f"{donde}: '{c}' debe ser un entero ≥ 0")
        if any(not isinstance(r[c], int) for c in CAMPOS_NUM):
            continue
        clave = (r["semana"], r["local"], r["marca"], r["tipo"])
        if clave in vistos:
            errores.append(f"{donde}: duplicado {clave}")
        vistos.add(clave)
        # El embudo no puede "crecer" hacia abajo
        if r["contactados"] > r["leads"]:
            errores.append(f"{donde}: contactados ({r['contactados']}) > leads ({r['leads']})")
        if r["citas"] > r["leads"]:
            errores.append(f"{donde}: citas ({r['citas']}) > leads ({r['leads']})")
        if r["asistencias"] > r["citas"]:
            errores.append(f"{donde}: asistencias ({r['asistencias']}) > citas ({r['citas']})")
        if r["citas"] > r["contactados"]:
            avisos.append(f"{donde}: citas > contactados (¿citas sin contacto previo? Es válido si el cliente agenda solo)")
        if r["ventas"] > r["asistencias"]:
            avisos.append(f"{donde}: ventas ({r['ventas']}) > asistencias ({r['asistencias']}); el cierre de citas asistidas pasaría de 100%")
        if normalizar(r["marca"]) not in marcas_conocidas:
            avisos.append(f"{donde}: marca '{r['marca']}' no está en data/marcas.json (saldrá como 'Sin asignar')")
    return regs


def main():
    marcas = cargar("marcas.json")
    conocidas = set()
    if marcas:
        for lista in marcas.get("importadores", {}).values():
            conocidas.update(normalizar(m) for m in lista)
    latest, history = cargar("latest.json"), cargar("history.json")
    r_l = revisar("latest.json", latest, conocidas)
    r_h = revisar("history.json", history, conocidas)

    sem_l = {r["semana"] for r in r_l if "semana" in r}
    sem_h = {r["semana"] for r in r_h if "semana" in r}
    if len(sem_l) > 1:
        avisos.append(f"latest.json trae varias semanas {sorted(sem_l)}; debería traer solo la semana en curso")
    if sem_l & sem_h:
        avisos.append(f"Semanas en latest.json y history.json a la vez {sorted(sem_l & sem_h)}: el dashboard usa latest.json")
    for nombre, doc in (("latest.json", latest), ("history.json", history)):
        if doc and doc.get("meta", {}).get("es_ejemplo"):
            avisos.append(f"{nombre}: meta.es_ejemplo = true → el dashboard muestra el banner de datos de ejemplo")
    if latest and not latest.get("meta", {}).get("actualizado"):
        avisos.append("latest.json: falta meta.actualizado (fecha y hora del corte)")

    print(f"history.json: {len(r_h)} filas, {len(sem_h)} semanas · latest.json: {len(r_l)} filas")
    for a in avisos[:25]:
        print("  AVISO ", a)
    if len(avisos) > 25:
        print(f"  … y {len(avisos) - 25} avisos más")
    for e in errores[:25]:
        print("  ERROR ", e)
    if len(errores) > 25:
        print(f"  … y {len(errores) - 25} errores más")
    print("OK: datos válidos" if not errores else f"{len(errores)} error(es): corrígelos antes de publicar")
    sys.exit(1 if errores else 0)


main()
