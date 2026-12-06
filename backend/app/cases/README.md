# Gemelos exploratorios (`backend/app/cases`)

Arma un gemelo de **cualquier nudo** con la red vial real de OpenStreetMap y lo corre en el mismo CTM de El Cortijo
(`engine/ctm.run`), en las 4 fases con la misma demanda y la misma semilla: `base`, `construction_raw`,
`construction_reinforced`, `post_construction`. No modifica nada de El Cortijo: su red, sus supuestos y sus tests siguen
iguales.

> Todo resultado de aquí se rotula **"Exploratorio: red OSM real, demanda supuesta (sin aforos)"** (`case.label`).
> La red es real; la demanda, los giros y la intervención son supuestos (`assumptions`, todos con `verified: false`).
> Sus cifras **no** se presentan igual que las de El Cortijo.

## API

```python
from backend.app.cases import fetch_osm, build_network, build_phase_params, run_case, load_spec

fetch_osm(bbox, cache_dir=None, timeout=60.0) -> Path
    # bbox = [W, S, E, N]. Baja de https://api.openstreetmap.org/api/0.6/map (User-Agent "nudocero-hackathon/1.0")
    # y cachea en backend/data/cache/osm_case_<hash>.osm. Usa bbox chicos (≈1 km²; la API corta a 50.000 nodos).
build_network(osm_path, spec) -> dict
    # arcos dirigidos (vías motorway/trunk/primary/secondary/tertiary y sus _link), fuentes y sumideros en el borde,
    # polo generador y arcos propuestos de la intervención.
build_phase_params(net, spec, phase) -> (PhaseParams, info)
    # PhaseParams para engine.ctm.run + info de demanda (fracción al polo, factor de escala de la demanda, etc.).
run_case(spec, osm_path=None) -> dict
    # corre las 4 fases. Sin osm_path usa spec["osmPath"] o fetch_osm(spec["bbox"]).
load_spec(path) -> dict   # .json o .yaml
```

## Cómo se arma la red

- **Vías**: `highway` ∈ motorway, trunk, primary, secondary, tertiary y sus `_link`. Se recortan al bbox.
- **Sentido**: respeta `oneway` (`yes`, `-1`, `no`); motorway, motorway_link y rotondas son de un sentido.
- **Pistas por sentido**: el tag `lanes` (si es bidireccional: `lanes:forward`/`lanes:backward` o `lanes`/2); si no hay
  tag, el valor por defecto de la clase (`CLASS_DEFAULTS`, supuesto).
- **Velocidad libre**: `maxspeed`, o la de la clase (motorway 80, trunk 70, primary/secondary 50, tertiary 40, enlaces 30 a 50 km/h).
- **Largo**: el real (haversine sobre la geometría). Un arco más corto que una celda del CTM (v_libre·dt) se modela con
  el largo de una celda (`realLengthM` informa el real), para que no actúe como cuello de botella artificial.
- **Nodos**: en las intersecciones. Los nodos de paso de una misma vía se unen (mismas pistas y velocidad).
- **Corredores**: por nombre de vía (`name` o `ref`, en slug: `avenida_americo_vespucio`). Los ramales sin nombre van a `enlaces`.
- **Bordes**: cada vía que cruza el borde del bbox da un arco **fuente** (entra) y/o **sumidero** (sale) de
  `borderLengthM` (200 m por defecto). Los sumideros descargan sin restricción.
- **Semáforos**: un arco con un nodo `highway=traffic_signals` en su recorrido queda con semáforo (verde = 50% del ciclo, `assumptions.yaml`).
- **Giros** (supuesto, sin conteos): en cada nodo, reparto proporcional a las pistas de salida, por `continueBonus` (2×)
  si se sigue por la misma vía, y sin vueltas en U (salvo calle sin salida).

## Demanda (supuesta)

1. Cada fuente de borde inyecta `sourceVc` (0,9) × capacidad de su arco (1.800 PCE/h/pista), con `truckShare` (8%) de camiones.
2. Si, con los giros supuestos, algún arco interno quedaría sobre `maxInternalVc` (1,0) en flujo libre (capacidad × verde
   si tiene semáforo), **todas** las fuentes se escalan por igual hasta que el más cargado quede en ese v/c. Evita un atasco
   total artificial por sumar entradas al 0,9 sin conocer el origen-destino. El factor sale en
   `phases.*.demandInfo.sourceScale` y en `assumptions`. `maxInternalVc: null` lo desactiva.
3. Polo generador: `outVehPerHour` entra a la red por `pole_out`; `inVehPerHour` se obtiene desviando hacia `pole_in`
   una fracción del tráfico que pasa por su nodo (calibrada con el flujo esperado, tope `maxShare` 0,5). Lo logrado
   queda en `demandInfo.poleExpectedInVehH`.
4. Misma demanda en las 4 fases. En la fase reforzada, `truckOffPeakShiftPct` mueve a valle solo los camiones que salen del polo.
5. Con un arco nuevo hacia el polo (`to: "pole"`, `poleShare`), esa fracción de la demanda del polo usa el arco nuevo y
   el resto sigue por la entrada original: la demanda total del polo no cambia.

## Formato del spec

```yaml
id: plaza_baquedano                 # opcional (slug del nombre)
name: Plaza Baquedano
description: texto libre
sources: [https://...]              # fuentes del problema (no de la demanda)
bbox: [-70.6380, -33.4395, -70.6300, -33.4345]   # W, S, E, N
seed: 42                             # opcional
horizonSec: 3600                     # opcional
horizonMonths: 24                    # curva de horas-persona

network:                             # opcional
  continueBonus: 2.0
  borderLengthM: 200
  turnWeights: {e0015: {e0014: 0.0}} # factor sobre giros puntuales (0 = prohibido; p. ej. retornos de doble calzada
                                     # que la regla "sin vueltas en U" no detecta). Sale en `assumptions`.
  turnWeightsSource: "por qué"       # opcional: fuente o justificación del supuesto

demand:                              # todo opcional
  sourceVc: 0.9
  sourceVcByClass: {tertiary: 0.6}
  truckShare: 0.08
  maxInternalVc: 1.0
  sourceOverrides: [{edgeId: src0003, vehPerHour: 1200}]

audit:
  corridors:                         # por id (slug) o nombre; por defecto todos
    - Avenida Providencia
    - {id: avenida_vicuna_mackenna, queueThresholdM: 250}
    - polo
  targets: [Avenida Providencia]     # los que la intervención busca aliviar
  defaultQueueThresholdM: 300

pole:                                # opcional: acceso o polo generador
  name: Mall proyectado
  location: [-70.6340, -33.4370]     # lon, lat
  accessPoint: [-70.6345, -33.4368]  # opcional: dónde se conecta la entrada (nodo más cercano)
  exitPoint: [-70.6335, -33.4372]    # opcional: dónde se conecta la salida
  inVehPerHour: 400
  outVehPerHour: 300
  truckShare: 0.05
  gateCapacityPceS: 0.12             # capacidad de recepción (portería); sin esto no tiene tope
  maxShare: 0.5
  demandSource: "Supuesto: IMIV no disponible"

construction:
  durationMonths: 6
  works:                             # arcos que pierden capacidad en obra
    - edges: {corridor: Avenida Providencia, near: [-70.6345, -33.4368], radiusM: 150}
      closedLanes: 1
      capFactor: 0.5                 # opcional (por defecto construction.rawCapacityFactor)
      freeFlowKmh: 25                # opcional (por defecto construction.rawFreeFlowKmh)
  reinforcement:
    nightWorkOnly: true              # en punta sin cierre de pistas, solo fricción (nightWorkCapacityFactor)
    truckOffPeakShiftPct: 30
    tempSignalsActive: true          # +verde a todos los semáforos (tempSignalsGreenBoost)
    extraCapacity: [{edges: {corridor: Merced}, extraCapPceS: 0.25}]

intervention:
  actions:
    - {type: capacity, edges: {...}, addLanes: 1}            # pista de desaceleración / ensanche
    - {type: capacity, edges: {...}, capFactor: 0.9}         # p. ej. fricción por un acceso sin pista de desaceleración
    - {type: new_edge, id: acceso_directo, from: [lon, lat], to: pole, lanes: 1, freeFlowKmh: 40, poleShare: 0.5}
    - {type: new_edge, id: conexion, from: [lon, lat], to: [lon, lat], via: [[lon, lat]], share: 0.2}
    - {type: signal_green, edges: {...}, greenBoost: 0.1}    # más verde (solo arcos con semáforo)
    - {type: adaptive_signals}                               # semáforos adaptativos en toda la red
    - {type: pole_gate, capPceS: 0.3}                        # bahía: sube la capacidad de recepción del polo
```

**Selector de arcos** (`edges`): `ids`, `corridor` (id o nombre), `near` [lon, lat] + `radiusM` (150), `bearingDeg`
(± `toleranceDeg` 45, para elegir un sentido) y `maxEdges`. Los filtros se combinan; con `near`, los más cercanos van primero.

Los factores por defecto de obra, el verde, la ocupación (1,4 por auto, 1,0 por camión), las horas punta por día y los
días por mes salen de `backend/data/assumptions.yaml` (`config.A()`), igual que en El Cortijo.

## Salida de `run_case`

```text
case            id, name, description, label (rótulo exploratorio), exploratory: true, sources, bbox
seed, horizonSec, reproducibleHash, computeTimeMs
network         source (OSM, ODbL), osmFile, nodeCount, signals, pole,
                corridors [{id, name, lengthM, audited, targeted}],
                edges [{id, corridor, corridorName, highway, role (road|source|sink|pole_in|pole_out),
                        lanes, freeFlowKmh, realLengthM, signal, proposedOnly, osmWayIds, coordinates [[lon, lat]]}]
assumptions     [{key, value, unit, source, verified: false}]
phases.<fase>   kpis {avgDelaySec, maxQueueMeters, completedTrips, pendingTrips, avgSpeedKmh, totalHoursLostPeak, generated}
                corridorDelaySec, corridorMaxQueueM
                spillback {movedCongestion, spillbackScore, verdict, targetsImproved, byCorridor [...]}
                edges.<id> {maxQueueM, peakOccupancy, minSpeedKmh, throughputVehH, loadVc, underConstruction, deltaQueueM}
                demandInfo {demandVehH, sourceScale, sourceScaleWorstEdge, poleTargetInVehH, poleExpectedInVehH, ...}
personHours     monthlyLossHoursRaw/Reinforced, monthlySavedHoursPost, constructionLostHours*, paybackMonths*,
                monthlyCurve [{month, netHoursRaw, netHoursReinforced}]
```

- `kpis`: la misma función que `/api/simulate` (`engine.simulate._kpis`).
- `spillback`: los mismos umbrales que `engine.kpis.build_spillback` (`assumptions.yaml › spillback`), aplicados a
  corredores arbitrarios. `build_spillback` no se reutiliza directamente porque recorre los 4 corredores fijos de El Cortijo.
- `personHours`: la fórmula de `engine.payback` (vehículos × ocupación × demora × horas punta × días hábiles); sin
  pasajeros de bus ni montos, que dependen de datos que un caso exploratorio no tiene.

## Prueba

`backend/tests/test_explore.py` corre un spec mínimo sobre `backend/tests/fixtures/osm_cortijo_main.osm` (recorte del
`.osm` cacheado de El Cortijo, solo vías principales).
