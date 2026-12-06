import { GroundTruthResponse } from "@/types/contract";
import snap from "./groundTruthSnapshot.json";

/**
 * Copia del snapshot en caché del backend (backend/data/cache/ground_truth_snapshot.json),
 * recortada a los campos del contrato. Se usa como estado inicial y si /api/ground-truth no responde.
 * No es un dato en vivo: la UI lo rotula "snapshot en caché" con su fecha de captura.
 */
export const GROUND_TRUTH_FALLBACK: GroundTruthResponse = {
  source: "cached_snapshot",
  fetchedAt: snap.fetchedAt,
  activeRoadworks: snap.activeRoadworks,
  tagTariffs: snap.tagTariffs,
  permits: snap.permits as GroundTruthResponse["permits"],
};
