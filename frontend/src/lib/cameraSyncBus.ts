export interface CameraState {
  center: [number, number];
  zoom: number;
  bearing: number;
  pitch: number;
}

/** Imperative camera sync bus between split-screen maps (zero React re-renders during drag/zoom). */
export class CameraSyncBus {
  private listeners = new Set<(cam: CameraState, sender: symbol) => void>();
  subscribe(fn: (cam: CameraState, sender: symbol) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
  emit(cam: CameraState, sender: symbol): void {
    this.listeners.forEach((fn) => fn(cam, sender));
  }
}
