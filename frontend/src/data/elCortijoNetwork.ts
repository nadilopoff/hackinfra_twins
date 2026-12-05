import { DemoPreset, NetworkGraph } from "@/types/contract";

/**
 * Topología simplificada pero georreferenciada con precisión real
 * sobre el nudo Centro de Empresas El Cortijo / Autopista Vespucio Norte / Ruta 5 Norte (Conchalí).
 * Centro real verificado: Av. Américo Vespucio 2680 (-70.69591, -33.36665).
 */
export const EL_CORTIJO_NETWORK: NetworkGraph = {
  scenarioId: "el_cortijo_vespucio",
  center: [-70.6962, -33.3658],
  zoom: 14.35,
  edges: [
    // 1. Vespucio Norte Troncal (Poniente -> Oriente, hacia Conchalí/Huechuraba)
    {
      id: "vn_troncal_w1",
      name: "Vespucio Norte Troncal (Tramo Ruta 5)",
      corridor: "vespucio_troncal",
      lanes: 3,
      lengthM: 820,
      freeFlowKmh: 90,
      coordinates: [
        [-70.7138, -33.3646],
        [-70.7082, -33.3649],
        [-70.7034, -33.3652],
      ],
    },
    {
      id: "vn_troncal_mid",
      name: "Vespucio Norte Troncal (Frente El Cortijo)",
      corridor: "vespucio_troncal",
      lanes: 3,
      lengthM: 760,
      freeFlowKmh: 90,
      isConstructionZone: true,
      coordinates: [
        [-70.7034, -33.3652],
        [-70.6986, -33.3656],
        [-70.6942, -33.3659],
      ],
    },
    {
      id: "vn_troncal_e1",
      name: "Vespucio Norte Troncal (Hacia Los Libertadores)",
      corridor: "vespucio_troncal",
      lanes: 3,
      lengthM: 880,
      freeFlowKmh: 90,
      coordinates: [
        [-70.6942, -33.3659],
        [-70.6884, -33.3663],
        [-70.6815, -33.3667],
      ],
    },
    // Vespucio Norte Troncal sentido contrario (Oriente -> Poniente)
    {
      id: "vn_troncal_rev",
      name: "Vespucio Norte Troncal (Oriente -> Poniente)",
      corridor: "vespucio_troncal",
      lanes: 3,
      lengthM: 1680,
      freeFlowKmh: 90,
      coordinates: [
        [-70.6815, -33.3659],
        [-70.6942, -33.3651],
        [-70.7034, -33.3644],
        [-70.7138, -33.3638],
      ],
    },

    // 2. Caletera Américo Vespucio Norte (donde ocurre el spillback clásico)
    {
      id: "caletera_w",
      name: "Caletera Vespucio Poniente",
      corridor: "caletera",
      lanes: 2,
      lengthM: 690,
      freeFlowKmh: 50,
      isConstructionZone: true,
      coordinates: [
        [-70.7082, -33.3658],
        [-70.7034, -33.3661],
        [-70.6990, -33.3665],
      ],
    },
    {
      id: "caletera_mid",
      name: "Caletera Frente El Cortijo (Nudo de Acceso)",
      corridor: "caletera",
      lanes: 2,
      lengthM: 540,
      freeFlowKmh: 45,
      isConstructionZone: true,
      coordinates: [
        [-70.6990, -33.3665],
        [-70.6959, -33.3668],
        [-70.6928, -33.3670],
      ],
    },
    {
      id: "caletera_e",
      name: "Caletera Hacia Independencia / Libertadores",
      corridor: "caletera",
      lanes: 2,
      lengthM: 760,
      freeFlowKmh: 50,
      coordinates: [
        [-70.6928, -33.3670],
        [-70.6876, -33.3673],
        [-70.6820, -33.3676],
      ],
    },

    // 3. Acceso y vialidad Centro de Empresas El Cortijo
    {
      id: "cortijo_access_in",
      name: "Ingreso Principal El Cortijo (Camiones & Autos)",
      corridor: "acceso_cortijo",
      lanes: 2,
      lengthM: 340,
      freeFlowKmh: 35,
      isConstructionZone: true,
      coordinates: [
        [-70.6974, -33.3666],
        [-70.6966, -33.3678],
        [-70.6959, -33.3692],
      ],
    },
    {
      id: "cortijo_direct_ramp",
      name: "Ramal Acceso Directo Vespucio -> El Cortijo (Propuesta)",
      corridor: "acceso_cortijo",
      lanes: 2,
      lengthM: 420,
      freeFlowKmh: 60,
      isProposedRamp: true,
      isConstructionZone: true,
      coordinates: [
        [-70.7024, -33.3653],
        [-70.6996, -33.3660],
        [-70.6974, -33.3666],
      ],
    },
    {
      id: "cortijo_ring",
      name: "Anillo Interno Bodegas & Oficinas El Cortijo",
      corridor: "acceso_cortijo",
      lanes: 2,
      lengthM: 580,
      freeFlowKmh: 30,
      coordinates: [
        [-70.6959, -33.3692],
        [-70.6938, -33.3696],
        [-70.6934, -33.3680],
        [-70.6948, -33.3669],
      ],
    },
    {
      id: "cortijo_detour_south",
      name: "Desvío Temporal de Refuerzo (Av. El Cortijo Sur)",
      corridor: "acceso_cortijo",
      lanes: 1,
      lengthM: 640,
      freeFlowKmh: 40,
      isDetour: true,
      coordinates: [
        [-70.6992, -33.3665],
        [-70.6990, -33.3694],
        [-70.6959, -33.3702],
        [-70.6938, -33.3696],
      ],
    },

    // 4. Enlace Ruta 5 Norte / Nudo Quilicura
    {
      id: "ruta5_norte_in",
      name: "Ruta 5 Norte -> Enlace Vespucio",
      corridor: "enlace_ruta5",
      lanes: 3,
      lengthM: 860,
      freeFlowKmh: 80,
      coordinates: [
        [-70.7086, -33.3578],
        [-70.7084, -33.3614],
        [-70.7082, -33.3649],
      ],
    },
    {
      id: "ruta5_sur_in",
      name: "Autopista Central (Sur -> Nudo Quilicura)",
      corridor: "enlace_ruta5",
      lanes: 3,
      lengthM: 840,
      freeFlowKmh: 80,
      coordinates: [
        [-70.7082, -33.3730],
        [-70.7082, -33.3690],
        [-70.7082, -33.3658],
      ],
    },
    {
      id: "enlace_r5_loop",
      name: "Lazo Incorporación Ruta 5 -> Caletera Vespucio",
      corridor: "enlace_ruta5",
      lanes: 2,
      lengthM: 490,
      freeFlowKmh: 45,
      coordinates: [
        [-70.7082, -33.3649],
        [-70.7064, -33.3666],
        [-70.7034, -33.3661],
      ],
    },
  ],
  landmarks: [
    {
      id: "el_cortijo_hub",
      label: "Centro de Empresas El Cortijo",
      sublabel: "Patagónica · Polo Logístico & Mall",
      kind: "hub",
      coordinates: [-70.6957, -33.3688],
    },
    {
      id: "nudo_quilicura",
      label: "Nudo Quilicura (Ruta 5 × Vespucio)",
      sublabel: "Enlace Autopista Central",
      kind: "junction",
      coordinates: [-70.7082, -33.3649],
    },
    {
      id: "portico_p8",
      label: "Pórtico TAG P8",
      sublabel: "Vespucio Norte · $653–$1.959",
      kind: "gantry",
      coordinates: [-70.7008, -33.3649],
    },
    {
      id: "metro_libertadores",
      label: "Metro Los Libertadores (L3)",
      sublabel: "Intermodal · Alto flujo peatonal/bus",
      kind: "metro",
      coordinates: [-70.6848, -33.3678],
    },
  ],
};

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: "trap_spillback",
    badge: "PRESET 1 · TRAMPA CLÁSICA",
    title: "Acceso Directo Simple (Mueve el Taco)",
    subtitle: "Abre ramal sin pista de desaceleración ni bahía de camiones: alivia El Cortijo pero genera derrame en Vespucio Norte.",
    recommendedPhase: "post_construction",
    accent: "red",
    request: {
      seed: 42,
      scenarioId: "el_cortijo_vespucio",
      demandProfile: {
        carsPerHour: 2450,
        trucksPerHour: 390,
        horizonSec: 3600,
        peakMultiplier: 1.0,
      },
      intervention: {
        directAccessRamp: true,
        decelerationLane: false,
        adaptiveSignals: false,
        dedicatedTruckBay: false,
      },
      construction: {
        durationMonths: 9,
        closedLanes: 2,
        nightWorkOnly: false,
        truckOffPeakShiftPct: 0,
        tempDetourActive: false,
        tempSignalsActive: false,
      },
      includeNearbyRoadworks: true,
    },
  },
  {
    id: "construction_valley",
    badge: "PRESET 2 · VALLE DE LA MUERTE",
    title: "Buen Diseño pero Sin Plan en Obra",
    subtitle: "Post-obra funciona bien, pero 9 meses de faena diurna sin mitigación colapsan la caletera (+44% demora) y disparan el Payback.",
    recommendedPhase: "construction_raw",
    accent: "amber",
    request: {
      seed: 42,
      scenarioId: "el_cortijo_vespucio",
      demandProfile: {
        carsPerHour: 2450,
        trucksPerHour: 390,
        horizonSec: 3600,
        peakMultiplier: 1.0,
      },
      intervention: {
        directAccessRamp: true,
        decelerationLane: true,
        adaptiveSignals: true,
        dedicatedTruckBay: true,
      },
      construction: {
        durationMonths: 9,
        closedLanes: 2,
        nightWorkOnly: false,
        truckOffPeakShiftPct: 0,
        tempDetourActive: false,
        tempSignalsActive: false,
      },
      includeNearbyRoadworks: true,
    },
  },
  {
    id: "nudocero_optimal",
    badge: "PRESET 3 · ÓPTIMO NUDOCERO",
    title: "Acceso + Pista + Plan de Refuerzo en Obra",
    subtitle: "Cero traslado de congestión, faena nocturna + 35% camiones fuera de punta y Payback Vial reducido a menos de 3 meses.",
    recommendedPhase: "construction_reinforced",
    accent: "emerald",
    request: {
      seed: 42,
      scenarioId: "el_cortijo_vespucio",
      demandProfile: {
        carsPerHour: 2450,
        trucksPerHour: 390,
        horizonSec: 3600,
        peakMultiplier: 1.0,
      },
      intervention: {
        directAccessRamp: true,
        decelerationLane: true,
        adaptiveSignals: true,
        dedicatedTruckBay: true,
      },
      construction: {
        durationMonths: 7,
        closedLanes: 1,
        nightWorkOnly: true,
        truckOffPeakShiftPct: 35,
        tempDetourActive: true,
        tempSignalsActive: true,
      },
      includeNearbyRoadworks: true,
    },
  },
];
