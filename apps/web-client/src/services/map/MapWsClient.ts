export interface MapWsCallbacks {
  onBinaryFrame: (buffer: ArrayBuffer) => void;
  onStatusChange?: (connected: boolean, closeCode?: number) => void;
}

export function buildAoiSubscribeFrame(
  dimension: number,
  centerCx: number,
  centerCz: number,
  radiusChunks: number,
): ArrayBuffer {
  const buf = new ArrayBuffer(18 + 11);
  const view = new DataView(buf);
  view.setUint8(0, 0x43); // 'C'
  view.setUint8(1, 0x4d); // 'M'
  view.setUint8(2, 1); // version
  view.setUint8(3, 0x05); // MSG_AOI_SUBSCRIBE
  view.setUint8(4, 0); // flags
  view.setUint8(5, dimension);
  view.setUint32(6, 1, true);
  view.setUint32(10, 11, true);
  view.setUint32(14, 11, true);

  view.setUint8(18, dimension);
  view.setInt32(19, centerCx, true);
  view.setInt32(23, centerCz, true);
  view.setUint8(27, Math.max(1, Math.min(16, radiusChunks)));
  view.setUint8(28, 0); // public mode
  return buf;
}

export class MapWsClient {
  private readonly url: string;
  private readonly callbacks: MapWsCallbacks;
  private ws: WebSocket | null = null;
  private disposed = false;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private lastAoi: { dimension: number; cx: number; cz: number; radius: number } = {
    dimension: 0,
    cx: 0,
    cz: 0,
    radius: 8,
  };

  constructor(url: string, callbacks: MapWsCallbacks) {
    this.url = url;
    this.callbacks = callbacks;
  }

  public connect(): void {
    if (this.disposed || typeof WebSocket === 'undefined') return;
    this.clearReconnectTimer();

    const ws = new WebSocket(this.url);
    ws.binaryType = 'arraybuffer';
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempt = 0;
      this.callbacks.onStatusChange?.(true);
      this.sendAoi(this.lastAoi.dimension, this.lastAoi.cx, this.lastAoi.cz, this.lastAoi.radius);
    };

    ws.onmessage = (event) => {
      if (event.data instanceof ArrayBuffer) {
        this.callbacks.onBinaryFrame(event.data);
      }
    };

    ws.onclose = (event) => {
      this.callbacks.onStatusChange?.(false, event.code);
      if (!this.disposed) {
        this.scheduleReconnect(event.code === 4008 ? 1500 : undefined);
      }
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  public sendAoi(
    dimension: number,
    centerCx: number,
    centerCz: number,
    radiusChunks: number,
  ): void {
    this.lastAoi = { dimension, cx: centerCx, cz: centerCz, radius: radiusChunks };
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(buildAoiSubscribeFrame(dimension, centerCx, centerCz, radiusChunks));
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.clearReconnectTimer();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  private scheduleReconnect(overrideDelayMs?: number): void {
    this.clearReconnectTimer();
    const delay =
      overrideDelayMs ?? Math.min(30_000, 1000 * 2 ** Math.min(5, this.reconnectAttempt));
    this.reconnectAttempt += 1;
    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}
