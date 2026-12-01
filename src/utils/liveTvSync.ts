import { db, doc, setDoc, onSnapshot } from '../firebase';
import type { NotePage, BezierPoint, StrokeObject } from '../types/note';

export interface LiveTvViewportPacket {
  t: 'vp';
  z: number;
  baseZ: number;
  px: number;
  py: number;
  w: number;
  h: number;
  pIdx: number;
  pW: number;
  ts: number;
}

export interface LiveTvInkPacket {
  t: 'ink';
  active: boolean;
  pageId: string;
  isLaser: boolean;
  tool: string;
  penType?: string;
  lineStyle?: 'solid' | 'dashed' | 'dotted';
  color: string;
  width: number;
  opacity: number;
  pts: BezierPoint[];
  laserPaths?: BezierPoint[][];
  laserAlpha?: number;
  viewportWidth?: number;
  viewportHeight?: number;
  ts: number;
}

export interface LiveTvErasePacket {
  t: 'erase';
  pageId: string;
  removedIds: string[];
  addedStrokes?: StrokeObject[];
  cursorPt?: { x: number; y: number; r: number } | null;
  ts: number;
}

export interface LiveTvStopwatchState {
  show: boolean;
  running: boolean;
  elapsedMs: number;
  pos: { x: number; y: number };
  width: number;
  speedMultiplier?: 1 | 2 | 5;
  senderViewport: { w: number; h: number };
}

export interface LiveTvSimPacket {
  t: 'sim';
  isSimulating: boolean;
  simCircuitSwitchClosed: boolean;
  simShowElectrons: boolean;
  simParticleStyle: 'green-energy' | 'blue-electrons';
  simFlowDirection: 'electrons' | 'conventional';
  simShowDarkWireTrack: boolean;
  simSpeedMultiplier: number;
  isSpringSimulating: boolean;
  isSpringPaused: boolean;
  springElapsedSec: number;
  draggingSpringDispPx: number | null;
  pendulumStopwatch?: LiveTvStopwatchState;
  heatStopwatch?: LiveTvStopwatchState;
  forceSimAnim?: any;
  atomReactionAnim?: any;
  heatSimRunning?: boolean;
  ts: number;
}

export interface LiveTvPagesPacket {
  t: 'pages';
  notebookId: string;
  notebookTitle: string;
  activePageIndex: number;
  pages: NotePage[];
  ts: number;
}

export interface LiveTvStrokeAddPacket {
  t: 'stroke-add';
  notebookId: string;
  pageId: string;
  stroke: StrokeObject;
  ts: number;
}

export interface LiveTvGravityPacket {
  t: 'gravity';
  offsets: Array<[string, { dx: number; dy: number; dAngle?: number; pivotX?: number; pivotY?: number }]>;
  hiddenIds?: string[];
  ts: number;
}

export interface LiveTvPingPacket {
  t: 'ping' | 'pong';
  ts: number;
}

export type LiveTvPacket =
  | LiveTvViewportPacket
  | LiveTvInkPacket
  | LiveTvErasePacket
  | LiveTvSimPacket
  | LiveTvPagesPacket
  | LiveTvStrokeAddPacket
  | LiveTvGravityPacket
  | LiveTvPingPacket;

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

const CHUNK_SIZE = 16000;

const NATIVE_HDMI_HIGH_FREQ_MIN_MS = 33; // ~30fps cap for vp/ink IPC so AirServer/HDMI never starves 120Hz Apple Pencil
const NATIVE_HDMI_PAGES_MIN_MS = 95; // ~10fps cap for full pages during rapid box/text dragging (instant trailing flush)
const HDMI_CACHED_BLOB_SENTINEL = '__EB_HDMI_CACHED__';
const sentNativeHdmiBlobs = new Map<string, string>();
let lastNativeHdmiVpMs = 0;
let pendingNativeHdmiVp: LiveTvViewportPacket | null = null;
let pendingNativeHdmiVpTimer: number | null = null;
let lastNativeHdmiInkMs = 0;
let pendingNativeHdmiInk: LiveTvInkPacket | null = null;
let pendingNativeHdmiInkTimer: number | null = null;
let lastNativeHdmiPagesMs = 0;
let pendingNativeHdmiPages: LiveTvPagesPacket | null = null;
let pendingNativeHdmiPagesTimer: number | null = null;
let lastNativeHdmiGravityMs = 0;
let pendingNativeHdmiGravity: LiveTvGravityPacket | null = null;
let pendingNativeHdmiGravityTimer: number | null = null;

export function resetNativeHdmiBlobCache(): void {
  sentNativeHdmiBlobs.clear();
}

function dedupePagesBlobsForNativeHdmi(packet: LiveTvPagesPacket): LiveTvPagesPacket {
  let anyReplaced = false;
  const nextPages = packet.pages.map((p) => {
    let pageChanged = false;
    let nextBg = p.backgroundDataUrl;
    if (nextBg && nextBg.length > 2000) {
      const key = `bg:${p.id}`;
      const sig = `${nextBg.length}:${nextBg.slice(0, 32)}:${nextBg.slice(-16)}`;
      if (sentNativeHdmiBlobs.get(key) === sig) {
        nextBg = HDMI_CACHED_BLOB_SENTINEL;
        pageChanged = true;
      } else {
        sentNativeHdmiBlobs.set(key, sig);
      }
    }
    let nextImgs = p.images;
    if (p.images && p.images.length > 0) {
      let imgsChanged = false;
      const mappedImgs = p.images.map((im) => {
        let imChanged = false;
        let nextDataUrl = im.dataUrl;
        let nextOrigUrl = im.originalDataUrl;
        if (nextDataUrl && nextDataUrl.length > 2000) {
          const key = `img:${im.id}`;
          const sig = `${nextDataUrl.length}:${nextDataUrl.slice(0, 32)}:${nextDataUrl.slice(-16)}`;
          if (sentNativeHdmiBlobs.get(key) === sig) {
            nextDataUrl = HDMI_CACHED_BLOB_SENTINEL;
            imChanged = true;
          } else {
            sentNativeHdmiBlobs.set(key, sig);
          }
        }
        if (nextOrigUrl && nextOrigUrl.length > 2000) {
          nextOrigUrl = undefined;
          imChanged = true;
        }
        if (imChanged) {
          imgsChanged = true;
          return { ...im, dataUrl: nextDataUrl, originalDataUrl: nextOrigUrl };
        }
        return im;
      });
      if (imgsChanged) {
        nextImgs = mappedImgs;
        pageChanged = true;
      }
    }
    if (pageChanged) {
      anyReplaced = true;
      return { ...p, backgroundDataUrl: nextBg, images: nextImgs };
    }
    return p;
  });
  return anyReplaced ? { ...packet, pages: nextPages } : packet;
}

function postNativeHdmiNow(packet: LiveTvPacket): boolean {
  const w = typeof window !== 'undefined' ? (window as any) : null;
  if (!w?.__bnNativeHdmiConnected) return false;
  const handler = w?.webkit?.messageHandlers?.explainboardsNative;
  if (!handler) return false;
  try {
    handler.postMessage({
      type: 'hdmi-packet',
      kind: packet.t,
      json: JSON.stringify(packet),
    });
    return Boolean(w.__bnNativeHdmiOnly);
  } catch {
    return false;
  }
}

function sendNativeHdmiPacket(packet: LiveTvPacket): boolean {
  const w = typeof window !== 'undefined' ? (window as any) : null;
  if (!w?.__bnNativeHdmiConnected) return false;
  if (!w?.webkit?.messageHandlers?.explainboardsNative) return false;
  const onlyNative = Boolean(w.__bnNativeHdmiOnly);

  if (packet.t === 'vp') {
    const now = performance.now();
    if (now - lastNativeHdmiVpMs >= NATIVE_HDMI_HIGH_FREQ_MIN_MS) {
      lastNativeHdmiVpMs = now;
      pendingNativeHdmiVp = null;
      if (pendingNativeHdmiVpTimer !== null) {
        window.clearTimeout(pendingNativeHdmiVpTimer);
        pendingNativeHdmiVpTimer = null;
      }
      return postNativeHdmiNow(packet);
    }
    pendingNativeHdmiVp = packet;
    if (pendingNativeHdmiVpTimer === null) {
      const wait = Math.max(8, NATIVE_HDMI_HIGH_FREQ_MIN_MS - (now - lastNativeHdmiVpMs));
      pendingNativeHdmiVpTimer = window.setTimeout(() => {
        pendingNativeHdmiVpTimer = null;
        if (pendingNativeHdmiVp) {
          lastNativeHdmiVpMs = performance.now();
          const pkt = pendingNativeHdmiVp;
          pendingNativeHdmiVp = null;
          postNativeHdmiNow(pkt);
        }
      }, wait);
    }
    return onlyNative;
  }

  if (packet.t === 'ink' && packet.active) {
    const now = performance.now();
    if (now - lastNativeHdmiInkMs >= NATIVE_HDMI_HIGH_FREQ_MIN_MS) {
      lastNativeHdmiInkMs = now;
      pendingNativeHdmiInk = null;
      if (pendingNativeHdmiInkTimer !== null) {
        window.clearTimeout(pendingNativeHdmiInkTimer);
        pendingNativeHdmiInkTimer = null;
      }
      return postNativeHdmiNow(packet);
    }
    pendingNativeHdmiInk = packet;
    if (pendingNativeHdmiInkTimer === null) {
      const wait = Math.max(8, NATIVE_HDMI_HIGH_FREQ_MIN_MS - (now - lastNativeHdmiInkMs));
      pendingNativeHdmiInkTimer = window.setTimeout(() => {
        pendingNativeHdmiInkTimer = null;
        if (pendingNativeHdmiInk) {
          lastNativeHdmiInkMs = performance.now();
          const pkt = pendingNativeHdmiInk;
          pendingNativeHdmiInk = null;
          postNativeHdmiNow(pkt);
        }
      }, wait);
    }
    return onlyNative;
  }

  // Coalesce live Gravity / Mechanics physics frames to ~30fps (0ms flush on reset `offsets.length === 0`)
  if (packet.t === 'gravity') {
    if (packet.offsets.length === 0) {
      pendingNativeHdmiGravity = null;
      if (pendingNativeHdmiGravityTimer !== null) {
        window.clearTimeout(pendingNativeHdmiGravityTimer);
        pendingNativeHdmiGravityTimer = null;
      }
      return postNativeHdmiNow(packet);
    }
    const now = performance.now();
    if (now - lastNativeHdmiGravityMs >= NATIVE_HDMI_HIGH_FREQ_MIN_MS) {
      lastNativeHdmiGravityMs = now;
      pendingNativeHdmiGravity = null;
      if (pendingNativeHdmiGravityTimer !== null) {
        window.clearTimeout(pendingNativeHdmiGravityTimer);
        pendingNativeHdmiGravityTimer = null;
      }
      return postNativeHdmiNow(packet);
    }
    pendingNativeHdmiGravity = packet;
    if (pendingNativeHdmiGravityTimer === null) {
      const wait = Math.max(8, NATIVE_HDMI_HIGH_FREQ_MIN_MS - (now - lastNativeHdmiGravityMs));
      pendingNativeHdmiGravityTimer = window.setTimeout(() => {
        pendingNativeHdmiGravityTimer = null;
        if (pendingNativeHdmiGravity) {
          lastNativeHdmiGravityMs = performance.now();
          const pkt = pendingNativeHdmiGravity;
          pendingNativeHdmiGravity = null;
          postNativeHdmiNow(pkt);
        }
      }, wait);
    }
    return onlyNative;
  }

  // Coalesce rapid `pages` pushes (e.g. 60fps box/text dragging) to ~10fps + deduplicate heavy base64 images
  if (packet.t === 'pages') {
    const now = performance.now();
    if (now - lastNativeHdmiPagesMs >= NATIVE_HDMI_PAGES_MIN_MS) {
      lastNativeHdmiPagesMs = now;
      pendingNativeHdmiPages = null;
      if (pendingNativeHdmiPagesTimer !== null) {
        window.clearTimeout(pendingNativeHdmiPagesTimer);
        pendingNativeHdmiPagesTimer = null;
      }
      return postNativeHdmiNow(dedupePagesBlobsForNativeHdmi(packet));
    }
    pendingNativeHdmiPages = packet;
    if (pendingNativeHdmiPagesTimer === null) {
      const wait = Math.max(16, NATIVE_HDMI_PAGES_MIN_MS - (now - lastNativeHdmiPagesMs));
      pendingNativeHdmiPagesTimer = window.setTimeout(() => {
        pendingNativeHdmiPagesTimer = null;
        if (pendingNativeHdmiPages) {
          lastNativeHdmiPagesMs = performance.now();
          const pkt = pendingNativeHdmiPages;
          pendingNativeHdmiPages = null;
          postNativeHdmiNow(dedupePagesBlobsForNativeHdmi(pkt));
        }
      }, wait);
    }
    return onlyNative;
  }

  // On stroke end (`ink` with `active === false`), cancel any stale queued active ink first
  if (packet.t === 'ink' && !packet.active) {
    pendingNativeHdmiInk = null;
    if (pendingNativeHdmiInkTimer !== null) {
      window.clearTimeout(pendingNativeHdmiInkTimer);
      pendingNativeHdmiInkTimer = null;
    }
  }

  return postNativeHdmiNow(packet);
}

function sendChunkedOverChannel(dc: RTCDataChannel, rawJson: string) {
  if (dc.readyState !== 'open') return false;
  try {
    if (rawJson.length <= CHUNK_SIZE) {
      dc.send(rawJson);
      return true;
    }
    const msgId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const total = Math.ceil(rawJson.length / CHUNK_SIZE);
    for (let i = 0; i < total; i++) {
      const part = rawJson.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
      dc.send(
        JSON.stringify({
          _chunk: true,
          id: msgId,
          i,
          n: total,
          d: part,
        })
      );
    }
    return true;
  } catch {
    return false;
  }
}

function buildFirestoreSafePagesJson(packet: LiveTvPagesPacket): string {
  const full = JSON.stringify(packet);
  if (full.length <= 750000) return full;
  // Strip heavy base64 backgrounds/images only if exceeding Firestore 1MB document limit;
  // WebRTC DataChannel still transmits 100% of full backgrounds & images without size limits.
  const slimPages: NotePage[] = packet.pages.map((p) => ({
    ...p,
    backgroundDataUrl:
      p.backgroundDataUrl && p.backgroundDataUrl.length > 80000 ? undefined : p.backgroundDataUrl,
    images: (p.images || []).map((im) =>
      im.dataUrl && im.dataUrl.length > 80000 ? { ...im, dataUrl: '' } : im
    ),
  }));
  const slim = JSON.stringify({ ...packet, pages: slimPages });
  if (slim.length <= 850000) return slim;
  const activeOnly = slimPages[packet.activePageIndex]
    ? [slimPages[packet.activePageIndex]]
    : slimPages.slice(0, 1);
  return JSON.stringify({
    ...packet,
    activePageIndex: 0,
    pages: activeOnly,
  });
}

export class LiveTvSenderEngine {
  private roomId: string;
  private senderId: string;
  private pc: RTCPeerConnection | null = null;
  private fastDc: RTCDataChannel | null = null;
  private stateDc: RTCDataChannel | null = null;
  private unsubFirestore: (() => void) | null = null;
  private currentReceiverId = '';
  private lastProcessedAnswer = '';
  private addedCandidateSet = new Set<string>();
  private localCandidates: RTCIceCandidateInit[] = [];
  private candidateFlushTimer: number | null = null;
  private pingTimer: number | null = null;

  private lastVpFirestoreWriteMs = 0;
  private pendingVpFirestoreTimer: number | null = null;
  private latestVpPacket: LiveTvViewportPacket | null = null;

  private lastInkFirestoreWriteMs = 0;
  private pendingInkFirestoreTimer: number | null = null;
  private latestInkPacket: LiveTvInkPacket | null = null;

  private lastPagesFirestoreWriteMs = 0;
  private pendingPagesFirestoreTimer: number | null = null;
  private latestPagesPacket: LiveTvPagesPacket | null = null;
  private latestSimPacket: LiveTvSimPacket | null = null;

  private onStatusChange?: (status: {
    connected: boolean;
    mode: 'webrtc' | 'cloud' | 'waiting';
    latencyMs: number | null;
  }) => void;

  private latencyMs: number | null = null;
  private isDestroyed = false;

  constructor(
    roomId: string,
    onStatusChange?: (status: {
      connected: boolean;
      mode: 'webrtc' | 'cloud' | 'waiting';
      latencyMs: number | null;
    }) => void
  ) {
    this.roomId = roomId;
    this.senderId = `tx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    this.onStatusChange = onStatusChange;
    this.start();
  }

  private emitStatus() {
    const isRtcOpen =
      this.fastDc?.readyState === 'open' || this.stateDc?.readyState === 'open';
    if (isRtcOpen) {
      this.onStatusChange?.({
        connected: true,
        mode: 'webrtc',
        latencyMs: this.latencyMs ?? 12,
      });
    } else if (this.currentReceiverId) {
      this.onStatusChange?.({
        connected: true,
        mode: 'cloud',
        latencyMs: this.latencyMs,
      });
    } else {
      this.onStatusChange?.({
        connected: false,
        mode: 'waiting',
        latencyMs: null,
      });
    }
  }

  private start() {
    if (typeof window !== 'undefined' && (window as any).__bnNativeHdmiOnly) {
      this.onStatusChange?.({
        connected: true,
        mode: 'webrtc',
        latencyMs: 0,
      });
      return;
    }
    const roomRef = doc(db, 'live_rooms', this.roomId);

    // Initialize room presence from iPad Sender
    void setDoc(
      roomRef,
      {
        roomId: this.roomId,
        senderId: this.senderId,
        rtcOfferJson: '',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    ).catch(() => {});

    this.unsubFirestore = onSnapshot(
      roomRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        const rxId = typeof data.receiverId === 'string' ? data.receiverId : '';

        // If a new Interactive Board receiver joined, create a fresh WebRTC Offer for it immediately!
        if (rxId && rxId !== this.currentReceiverId) {
          this.currentReceiverId = rxId;
          this.lastProcessedAnswer = '';
          this.addedCandidateSet.clear();
          this.emitStatus();
          void this.setupPeerConnectionForReceiver(rxId);
          return;
        }

        // Process SDP Answer from this receiver
        if (
          rxId &&
          rxId === this.currentReceiverId &&
          typeof data.rtcAnswerJson === 'string' &&
          data.rtcAnswerJson.length > 0 &&
          data.rtcAnswerJson !== this.lastProcessedAnswer
        ) {
          try {
            const parsed = JSON.parse(data.rtcAnswerJson);
            if (
              parsed &&
              parsed.receiverId === rxId &&
              parsed.sdp &&
              this.pc &&
              this.pc.signalingState === 'have-local-offer'
            ) {
              this.lastProcessedAnswer = data.rtcAnswerJson;
              void this.pc.setRemoteDescription(new RTCSessionDescription(parsed.sdp)).catch(() => {});
            }
          } catch {
            // ignore
          }
        }

        // Process ICE Candidates from receiver
        if (
          rxId &&
          rxId === this.currentReceiverId &&
          typeof data.receiverCandidatesJson === 'string' &&
          data.receiverCandidatesJson.length > 2 &&
          this.pc
        ) {
          try {
            const cands = JSON.parse(data.receiverCandidatesJson);
            if (Array.isArray(cands)) {
              for (const c of cands) {
                const key = JSON.stringify(c);
                if (!this.addedCandidateSet.has(key)) {
                  this.addedCandidateSet.add(key);
                  void this.pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
                }
              }
            }
          } catch {
            // ignore
          }
        }
      },
      () => {}
    );

    this.pingTimer = window.setInterval(() => {
      if (this.fastDc?.readyState === 'open') {
        try {
          this.fastDc.send(JSON.stringify({ t: 'ping', ts: performance.now() }));
        } catch {
          // ignore
        }
      }
    }, 2000);
  }

  private async setupPeerConnectionForReceiver(rxId: string) {
    if (this.pc) {
      try {
        this.pc.close();
      } catch {
        // ignore
      }
    }
    this.localCandidates = [];
    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.pc = pc;

    // 1. Ultra-low-latency UDP-like channel for 60fps Zoom/Pan & Wet Ink/Laser
    const fastDc = pc.createDataChannel('live-fast', {
      ordered: false,
      maxRetransmits: 0,
    });
    this.fastDc = fastDc;

    // 2. Reliable ordered channel for full page strokes & simulation state
    const stateDc = pc.createDataChannel('live-state', {
      ordered: true,
    });
    this.stateDc = stateDc;

    const onChannelOpen = () => {
      // Cancel pending Cloud fallback timers ONLY for channels that are actually open (0 Firestore writes!)
      if (fastDc.readyState === 'open' && this.pendingVpFirestoreTimer !== null) {
        window.clearTimeout(this.pendingVpFirestoreTimer);
        this.pendingVpFirestoreTimer = null;
      }
      if (
        (fastDc.readyState === 'open' || stateDc.readyState === 'open') &&
        this.pendingInkFirestoreTimer !== null
      ) {
        window.clearTimeout(this.pendingInkFirestoreTimer);
        this.pendingInkFirestoreTimer = null;
      }
      if (stateDc.readyState === 'open' && this.pendingPagesFirestoreTimer !== null) {
        window.clearTimeout(this.pendingPagesFirestoreTimer);
        this.pendingPagesFirestoreTimer = null;
      }
      this.emitStatus();
      // Immediately push current viewport, sim state, and full pages over WebRTC!
      if (this.latestVpPacket && fastDc.readyState === 'open') {
        sendChunkedOverChannel(fastDc, JSON.stringify(this.latestVpPacket));
      }
      if (this.latestSimPacket && stateDc.readyState === 'open') {
        sendChunkedOverChannel(stateDc, JSON.stringify(this.latestSimPacket));
      }
      if (this.latestPagesPacket && stateDc.readyState === 'open') {
        sendChunkedOverChannel(stateDc, JSON.stringify(this.latestPagesPacket));
      }
    };

    let didFlushCloseFallback = false;
    const onChannelClose = () => {
      this.emitStatus();
      // If WebRTC drops mid-lesson while still broadcasting, push one catch-up snapshot to Firestore
      // so the Receiver's Cloud fallback immediately reflects the latest page/viewport/sim state.
      if (
        !didFlushCloseFallback &&
        !this.isDestroyed &&
        Boolean(this.currentReceiverId) &&
        this.fastDc === fastDc &&
        this.stateDc === stateDc &&
        fastDc.readyState !== 'open' &&
        stateDc.readyState !== 'open'
      ) {
        didFlushCloseFallback = true;
        const payload: Record<string, string> = {
          roomId: this.roomId,
          updatedAt: new Date().toISOString(),
        };
        if (this.latestVpPacket) {
          payload.viewportJson = JSON.stringify(this.latestVpPacket);
        }
        if (this.latestSimPacket) {
          payload.simStateJson = JSON.stringify(this.latestSimPacket);
        }
        if (this.latestPagesPacket) {
          payload.pageJson = buildFirestoreSafePagesJson(this.latestPagesPacket);
        }
        if (Object.keys(payload).length > 2) {
          void setDoc(doc(db, 'live_rooms', this.roomId), payload, { merge: true }).catch(() => {});
        }
      }
    };

    fastDc.onopen = onChannelOpen;
    stateDc.onopen = onChannelOpen;
    fastDc.onclose = onChannelClose;
    stateDc.onclose = onChannelClose;

    fastDc.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg?.t === 'pong' && typeof msg.ts === 'number') {
          const rtt = Math.max(1, Math.round((performance.now() - msg.ts) * 0.5));
          this.latencyMs = rtt;
          this.emitStatus();
        }
      } catch {
        // ignore
      }
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.localCandidates.push(ev.candidate.toJSON());
        if (this.candidateFlushTimer === null) {
          this.candidateFlushTimer = window.setTimeout(() => {
            this.candidateFlushTimer = null;
            void setDoc(
              doc(db, 'live_rooms', this.roomId),
              {
                roomId: this.roomId,
                senderCandidatesJson: JSON.stringify(this.localCandidates.slice(-35)),
                updatedAt: new Date().toISOString(),
              },
              { merge: true }
            ).catch(() => {});
          }, 80);
        }
      }
    };

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const payload: Record<string, string> = {
        roomId: this.roomId,
        senderId: this.senderId,
        rtcOfferJson: JSON.stringify({
          receiverId: rxId,
          sdp: pc.localDescription,
        }),
        senderCandidatesJson: '[]',
        updatedAt: new Date().toISOString(),
      };
      if (this.latestVpPacket) {
        payload.viewportJson = JSON.stringify(this.latestVpPacket);
      }
      if (this.latestSimPacket) {
        payload.simStateJson = JSON.stringify(this.latestSimPacket);
      }
      if (this.latestPagesPacket) {
        payload.pageJson = buildFirestoreSafePagesJson(this.latestPagesPacket);
      }
      await setDoc(doc(db, 'live_rooms', this.roomId), payload, { merge: true });
    } catch {
      // ignore
    }
  }

  public sendViewport(vp: Omit<LiveTvViewportPacket, 't' | 'ts'>) {
    const packet: LiveTvViewportPacket = {
      ...vp,
      t: 'vp',
      ts: Date.now(),
    };
    this.latestVpPacket = packet;
    if (sendNativeHdmiPacket(packet)) return;

    // 1. Instant 60fps WebRTC DataChannel send (< 10ms latency, 0 Firestore writes!)
    const sentRtc =
      this.fastDc?.readyState === 'open' &&
      sendChunkedOverChannel(this.fastDc, JSON.stringify(packet));
    if (sentRtc) {
      if (this.pendingVpFirestoreTimer !== null) {
        window.clearTimeout(this.pendingVpFirestoreTimer);
        this.pendingVpFirestoreTimer = null;
      }
      return;
    }

    // 2. Throttled Firestore fallback (300ms) ONLY when WebRTC P2P is NOT connected
    const now = performance.now();
    const minInterval = 300;
    const elapsed = now - this.lastVpFirestoreWriteMs;
    if (elapsed >= minInterval) {
      this.lastVpFirestoreWriteMs = now;
      void setDoc(
        doc(db, 'live_rooms', this.roomId),
        {
          roomId: this.roomId,
          viewportJson: JSON.stringify(packet),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});
    } else if (this.pendingVpFirestoreTimer === null) {
      this.pendingVpFirestoreTimer = window.setTimeout(() => {
        this.pendingVpFirestoreTimer = null;
        if (this.fastDc?.readyState === 'open') return;
        this.lastVpFirestoreWriteMs = performance.now();
        if (this.latestVpPacket) {
          void setDoc(
            doc(db, 'live_rooms', this.roomId),
            {
              roomId: this.roomId,
              viewportJson: JSON.stringify(this.latestVpPacket),
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          ).catch(() => {});
        }
      }, minInterval - elapsed);
    }
    return false;
  }

  public sendLiveInk(ink: Omit<LiveTvInkPacket, 't' | 'ts'>) {
    const packet: LiveTvInkPacket = {
      ...ink,
      t: 'ink',
      ts: Date.now(),
    };
    this.latestInkPacket = packet;
    if (sendNativeHdmiPacket(packet)) return;

    // 1. Instant 60fps WebRTC DataChannel send (prefer reliable stateDc for stroke end; 0 Firestore writes!)
    const raw = JSON.stringify(packet);
    const sentRtc = !ink.active
      ? (this.stateDc?.readyState === 'open' && sendChunkedOverChannel(this.stateDc, raw)) ||
        (this.fastDc?.readyState === 'open' && sendChunkedOverChannel(this.fastDc, raw))
      : (this.fastDc?.readyState === 'open' && sendChunkedOverChannel(this.fastDc, raw)) ||
        (this.stateDc?.readyState === 'open' && sendChunkedOverChannel(this.stateDc, raw));
    if (sentRtc) {
      if (this.pendingInkFirestoreTimer !== null) {
        window.clearTimeout(this.pendingInkFirestoreTimer);
        this.pendingInkFirestoreTimer = null;
      }
      return;
    }

    // 2. Throttled Firestore fallback (280ms while drawing, 0ms on stroke end) ONLY when WebRTC is NOT connected
    const now = performance.now();
    const minInterval = !ink.active ? 0 : 280;
    const elapsed = now - this.lastInkFirestoreWriteMs;
    if (elapsed >= minInterval) {
      this.lastInkFirestoreWriteMs = now;
      if (raw.length <= 90000) {
        void setDoc(
          doc(db, 'live_rooms', this.roomId),
          {
            roomId: this.roomId,
            liveInkJson: raw,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        ).catch(() => {});
      }
    } else if (this.pendingInkFirestoreTimer === null) {
      this.pendingInkFirestoreTimer = window.setTimeout(() => {
        this.pendingInkFirestoreTimer = null;
        if (this.fastDc?.readyState === 'open' || this.stateDc?.readyState === 'open') return;
        this.lastInkFirestoreWriteMs = performance.now();
        if (this.latestInkPacket) {
          const latestRaw = JSON.stringify(this.latestInkPacket);
          if (latestRaw.length <= 90000) {
            void setDoc(
              doc(db, 'live_rooms', this.roomId),
              {
                roomId: this.roomId,
                liveInkJson: latestRaw,
                updatedAt: new Date().toISOString(),
              },
              { merge: true }
            ).catch(() => {});
          }
        }
      }, minInterval - elapsed);
    }
    return false;
  }

  public sendLiveErase(eraseData: Omit<LiveTvErasePacket, 't' | 'ts'>) {
    const packet: LiveTvErasePacket = {
      ...eraseData,
      t: 'erase',
      ts: Date.now(),
    };
    if (sendNativeHdmiPacket(packet)) return;
    const raw = JSON.stringify(packet);

    // 1. Instant <10ms WebRTC DataChannel send (both fastDc and stateDc for guaranteed + immediate delivery, 0 Firestore writes!)
    const sentFast =
      this.fastDc?.readyState === 'open' && sendChunkedOverChannel(this.fastDc, raw);
    const sentState =
      this.stateDc?.readyState === 'open' && sendChunkedOverChannel(this.stateDc, raw);
    if (sentFast || sentState) {
      return;
    }

    // 2. Cloud stream fallback ONLY when WebRTC P2P is NOT connected
    const hasStrokeDiff =
      eraseData.removedIds.length > 0 ||
      Boolean(eraseData.addedStrokes && eraseData.addedStrokes.length > 0);
    if (raw.length <= 90000) {
      const now = performance.now();
      const minInterval = hasStrokeDiff ? 0 : 280;
      const elapsed = now - this.lastInkFirestoreWriteMs;
      if (elapsed >= minInterval) {
        this.lastInkFirestoreWriteMs = now;
        void setDoc(
          doc(db, 'live_rooms', this.roomId),
          {
            roomId: this.roomId,
            liveInkJson: raw,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        ).catch(() => {});
      }
    }
  }

  public sendSimState(sim: Omit<LiveTvSimPacket, 't' | 'ts'>) {
    const packet: LiveTvSimPacket = {
      ...sim,
      t: 'sim',
      ts: Date.now(),
    };
    this.latestSimPacket = packet;
    if (sendNativeHdmiPacket(packet)) return;
    const raw = JSON.stringify(packet);
    const sentRtc =
      (this.stateDc?.readyState === 'open' && sendChunkedOverChannel(this.stateDc, raw)) ||
      (this.fastDc?.readyState === 'open' && sendChunkedOverChannel(this.fastDc, raw));
    if (sentRtc) {
      return;
    }
    void setDoc(
      doc(db, 'live_rooms', this.roomId),
      {
        roomId: this.roomId,
        simStateJson: raw,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    ).catch(() => {});
  }

  public sendGravityOffsets(
    offsets: LiveTvGravityPacket['offsets'],
    hiddenIds?: string[]
  ) {
    const packet: LiveTvGravityPacket = {
      t: 'gravity',
      offsets,
      hiddenIds,
      ts: Date.now(),
    };
    if (sendNativeHdmiPacket(packet)) return;
    if (this.fastDc?.readyState === 'open') {
      sendChunkedOverChannel(this.fastDc, JSON.stringify(packet));
    } else if (offsets.length === 0 && this.stateDc?.readyState === 'open') {
      sendChunkedOverChannel(this.stateDc, JSON.stringify(packet));
    }
  }

  public sendStrokeAdd(delta: Omit<LiveTvStrokeAddPacket, 't' | 'ts'>) {
    const packet: LiveTvStrokeAddPacket = {
      ...delta,
      t: 'stroke-add',
      ts: Date.now(),
    };
    if (this.latestPagesPacket && this.latestPagesPacket.notebookId === delta.notebookId) {
      this.latestPagesPacket = {
        ...this.latestPagesPacket,
        ts: packet.ts,
        pages: this.latestPagesPacket.pages.map((p) =>
          p.id === delta.pageId ? { ...p, strokes: [...p.strokes, delta.stroke] } : p
        ),
      };
    }
    if (sendNativeHdmiPacket(packet)) return;
    const sentRtc =
      this.stateDc?.readyState === 'open' &&
      sendChunkedOverChannel(this.stateDc, JSON.stringify(packet));
    if (sentRtc) return;
    // Fallback to normal throttled full-page Firestore sync if neither Native HDMI nor WebRTC is open
    if (this.latestPagesPacket) {
      this.sendPages({
        notebookId: this.latestPagesPacket.notebookId,
        notebookTitle: this.latestPagesPacket.notebookTitle,
        activePageIndex: this.latestPagesPacket.activePageIndex,
        pages: this.latestPagesPacket.pages,
      });
    }
  }

  public sendPages(pagesData: Omit<LiveTvPagesPacket, 't' | 'ts'>): boolean {
    const prev = this.latestPagesPacket;
    if (
      prev &&
      prev.notebookId === pagesData.notebookId &&
      prev.activePageIndex === pagesData.activePageIndex &&
      prev.pages.length === pagesData.pages.length
    ) {
      let changedIdx = -1;
      let multi = false;
      for (let i = 0; i < pagesData.pages.length; i++) {
        if (pagesData.pages[i] !== prev.pages[i]) {
          if (changedIdx !== -1) {
            multi = true;
            break;
          }
          changedIdx = i;
        }
      }
      if (!multi && changedIdx !== -1) {
        const p0 = prev.pages[changedIdx];
        const p1 = pagesData.pages[changedIdx];
        const n0 = p0.strokes.length;
        if (
          p1.id === p0.id &&
          p1.strokes.length === n0 + 1 &&
          p1.texts === p0.texts &&
          p1.images === p0.images &&
          p1.layers === p0.layers &&
          p1.tapes === p0.tapes &&
          p1.angleMarks === p0.angleMarks &&
          p1.backgroundDataUrl === p0.backgroundDataUrl &&
          p1.heatSims === p0.heatSims &&
          p1.springSims === p0.springSims &&
          p1.circuitSims === p0.circuitSims &&
          p1.forceSims === p0.forceSims &&
          p1.atomSims === p0.atomSims &&
          (n0 === 0 || p1.strokes[n0 - 1]?.id === p0.strokes[n0 - 1]?.id)
        ) {
          this.sendStrokeAdd({
            notebookId: pagesData.notebookId,
            pageId: p1.id,
            stroke: p1.strokes[n0],
          });
          return true;
        }
      }
    }
    const packet: LiveTvPagesPacket = {
      ...pagesData,
      t: 'pages',
      ts: Date.now(),
    };
    this.latestPagesPacket = packet;
    if (sendNativeHdmiPacket(packet)) return false;
    const sentRtc =
      this.stateDc?.readyState === 'open' &&
      sendChunkedOverChannel(this.stateDc, JSON.stringify(packet));
    if (sentRtc) {
      if (this.pendingPagesFirestoreTimer !== null) {
        window.clearTimeout(this.pendingPagesFirestoreTimer);
        this.pendingPagesFirestoreTimer = null;
      }
      return false;
    }

    // Throttled Firestore fallback (1500ms) ONLY when WebRTC P2P is NOT connected
    const now = performance.now();
    const minInterval = 1500;
    const elapsed = now - this.lastPagesFirestoreWriteMs;
    if (elapsed >= minInterval) {
      this.lastPagesFirestoreWriteMs = now;
      const safeFirestoreJson = buildFirestoreSafePagesJson(packet);
      void setDoc(
        doc(db, 'live_rooms', this.roomId),
        {
          roomId: this.roomId,
          pageJson: safeFirestoreJson,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});
    } else if (this.pendingPagesFirestoreTimer === null) {
      this.pendingPagesFirestoreTimer = window.setTimeout(() => {
        this.pendingPagesFirestoreTimer = null;
        if (this.stateDc?.readyState === 'open') return;
        this.lastPagesFirestoreWriteMs = performance.now();
        if (this.latestPagesPacket) {
          const safeFirestoreJson = buildFirestoreSafePagesJson(this.latestPagesPacket);
          void setDoc(
            doc(db, 'live_rooms', this.roomId),
            {
              roomId: this.roomId,
              pageJson: safeFirestoreJson,
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          ).catch(() => {});
        }
      }, minInterval - elapsed);
    }
    return false;
  }

  public forceHandshake() {
    this.senderId = `tx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    this.currentReceiverId = '';
    this.lastProcessedAnswer = '';
    this.addedCandidateSet.clear();
    const payload: Record<string, unknown> = {
      roomId: this.roomId,
      senderId: this.senderId,
      rtcOfferJson: '',
      updatedAt: new Date().toISOString(),
    };
    if (this.latestVpPacket) {
      payload.viewportJson = JSON.stringify(this.latestVpPacket);
    }
    if (this.latestSimPacket) {
      payload.simStateJson = JSON.stringify(this.latestSimPacket);
    }
    if (this.latestPagesPacket) {
      payload.pageJson = buildFirestoreSafePagesJson(this.latestPagesPacket);
    }
    void setDoc(doc(db, 'live_rooms', this.roomId), payload, { merge: true }).catch(() => {});
  }

  public stopBroadcast() {
    void setDoc(
      doc(db, 'live_rooms', this.roomId),
      {
        roomId: this.roomId,
        senderId: '',
        rtcOfferJson: '',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    ).catch(() => {});
    this.destroy();
  }

  public destroy() {
    this.isDestroyed = true;
    if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
    if (this.candidateFlushTimer !== null) window.clearTimeout(this.candidateFlushTimer);
    if (this.pendingVpFirestoreTimer !== null) window.clearTimeout(this.pendingVpFirestoreTimer);
    if (this.pendingInkFirestoreTimer !== null) window.clearTimeout(this.pendingInkFirestoreTimer);
    if (this.pendingPagesFirestoreTimer !== null) window.clearTimeout(this.pendingPagesFirestoreTimer);
    this.unsubFirestore?.();
    try {
      this.fastDc?.close();
      this.stateDc?.close();
      this.pc?.close();
    } catch {
      // ignore
    }
  }
}

export class LiveTvReceiverEngine {
  private roomId: string;
  private receiverId: string;
  private lastSenderId = '';
  private pc: RTCPeerConnection | null = null;
  private unsubFirestore: (() => void) | null = null;
  private lastOfferStr = '';
  private addedCandidateSet = new Set<string>();
  private localCandidates: RTCIceCandidateInit[] = [];
  private candidateFlushTimer: number | null = null;
  private chunkBuffers = new Map<string, { parts: string[]; received: number; total: number }>();
  private isRtcConnected = false;

  private lastVpTs = 0;
  private lastInkTs = 0;
  private lastEraseTs = 0;
  private lastSimTs = 0;
  private lastPagesTs = 0;

  private lastCloudPageStr = '';
  private lastCloudSimStr = '';
  private lastCloudVpStr = '';
  private lastCloudInkStr = '';

  private onPacket: (packet: LiveTvPacket, via: 'webrtc' | 'cloud') => void;
  private onConnectionModeChange?: (mode: 'webrtc' | 'cloud' | 'connecting') => void;

  constructor(
    roomId: string,
    onPacket: (packet: LiveTvPacket, via: 'webrtc' | 'cloud') => void,
    onConnectionModeChange?: (mode: 'webrtc' | 'cloud' | 'connecting') => void
  ) {
    this.roomId = roomId;
    this.receiverId = `rx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    this.onPacket = onPacket;
    this.onConnectionModeChange = onConnectionModeChange;
    this.start();
  }

  private handleIncomingRaw(raw: string, via: 'webrtc' | 'cloud', replyDc?: RTCDataChannel) {
    try {
      const parsed = JSON.parse(raw);
      if (!parsed) return;

      // Reassemble chunked WebRTC messages
      if (parsed._chunk && typeof parsed.id === 'string') {
        let entry = this.chunkBuffers.get(parsed.id);
        if (!entry) {
          entry = { parts: new Array(parsed.n).fill(''), received: 0, total: parsed.n };
          this.chunkBuffers.set(parsed.id, entry);
        }
        if (entry.parts[parsed.i] === '') {
          entry.parts[parsed.i] = parsed.d;
          entry.received++;
        }
        if (entry.received === entry.total) {
          this.chunkBuffers.delete(parsed.id);
          const fullJson = entry.parts.join('');
          this.handleIncomingRaw(fullJson, via, replyDc);
        }
        return;
      }

      if (parsed.t === 'ping' && replyDc && replyDc.readyState === 'open') {
        replyDc.send(JSON.stringify({ t: 'pong', ts: parsed.ts }));
        return;
      }

      const ts = typeof parsed.ts === 'number' ? parsed.ts : Date.now();
      if (parsed.t === 'vp') {
        if (ts <= this.lastVpTs && via === 'cloud') return;
        this.lastVpTs = Math.max(this.lastVpTs, ts);
        this.onPacket(parsed as LiveTvViewportPacket, via);
      } else if (parsed.t === 'ink') {
        if (ts <= this.lastInkTs && via === 'cloud') return;
        this.lastInkTs = Math.max(this.lastInkTs, ts);
        this.onPacket(parsed as LiveTvInkPacket, via);
      } else if (parsed.t === 'erase') {
        if (ts <= this.lastEraseTs) return;
        this.lastEraseTs = ts;
        this.lastPagesTs = Math.max(this.lastPagesTs, ts);
        this.onPacket(parsed as LiveTvErasePacket, via);
      } else if (parsed.t === 'sim') {
        if (ts <= this.lastSimTs && via === 'cloud') return;
        this.lastSimTs = Math.max(this.lastSimTs, ts);
        this.onPacket(parsed as LiveTvSimPacket, via);
      } else if (parsed.t === 'pages') {
        if (ts <= this.lastPagesTs && via === 'cloud') return;
        this.lastPagesTs = Math.max(this.lastPagesTs, ts);
        this.onPacket(parsed as LiveTvPagesPacket, via);
      }
    } catch {
      // ignore
    }
  }

  private start() {
    const isNativeHdmiRx =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('nativeHdmi') === '1';
    if (isNativeHdmiRx) {
      this.isRtcConnected = true;
      this.onConnectionModeChange?.('webrtc');
      (window as any).__explainboardsReceiveNativeHdmi = (packet: LiveTvPacket) => {
        if (packet && typeof packet.t === 'string') {
          this.onPacket(packet, 'webrtc');
        }
      };
      try {
        (window as any)?.webkit?.messageHandlers?.explainboardsHdmiReceiver?.postMessage({
          type: 'hdmi-receiver-ready',
        });
      } catch {
        // ignore
      }
      return;
    }

    this.onConnectionModeChange?.('connecting');
    const roomRef = doc(db, 'live_rooms', this.roomId);

    // Announce receiver presence so sender creates a fresh WebRTC offer
    void setDoc(
      roomRef,
      {
        roomId: this.roomId,
        receiverId: this.receiverId,
        rtcAnswerJson: '',
        receiverCandidatesJson: '[]',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    ).catch(() => {});

    this.unsubFirestore = onSnapshot(
      roomRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();

        // Detect when the teacher starts or restarts broadcasting from the iPad (new senderId)
        if (typeof data.senderId === 'string' && data.senderId.length > 0 && data.senderId !== this.lastSenderId) {
          const hadPrevSender = this.lastSenderId.length > 0;
          this.lastSenderId = data.senderId;
          if (hadPrevSender) {
            this.isRtcConnected = false;
            this.lastOfferStr = '';
            this.receiverId = `rx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
            void setDoc(
              roomRef,
              {
                roomId: this.roomId,
                receiverId: this.receiverId,
                rtcAnswerJson: '',
                receiverCandidatesJson: '[]',
                updatedAt: new Date().toISOString(),
              },
              { merge: true }
            ).catch(() => {});
          }
        }

        // 1. Immediately apply Firestore state packets when changed (instant startup + continuous fallback)
        if (!this.isRtcConnected) {
          this.onConnectionModeChange?.('cloud');
        }
        if (
          typeof data.pageJson === 'string' &&
          data.pageJson.length > 2 &&
          data.pageJson !== this.lastCloudPageStr
        ) {
          this.lastCloudPageStr = data.pageJson;
          if (!this.isRtcConnected || this.lastPagesTs === 0) {
            this.handleIncomingRaw(data.pageJson, 'cloud');
          }
        }
        if (
          typeof data.simStateJson === 'string' &&
          data.simStateJson.length > 2 &&
          data.simStateJson !== this.lastCloudSimStr
        ) {
          this.lastCloudSimStr = data.simStateJson;
          if (!this.isRtcConnected || this.lastSimTs === 0) {
            this.handleIncomingRaw(data.simStateJson, 'cloud');
          }
        }
        if (
          typeof data.liveInkJson === 'string' &&
          data.liveInkJson.length > 2 &&
          data.liveInkJson !== this.lastCloudInkStr
        ) {
          this.lastCloudInkStr = data.liveInkJson;
          this.handleIncomingRaw(data.liveInkJson, 'cloud');
        }
        if (!this.isRtcConnected) {
          if (
            typeof data.viewportJson === 'string' &&
            data.viewportJson.length > 2 &&
            data.viewportJson !== this.lastCloudVpStr
          ) {
            this.lastCloudVpStr = data.viewportJson;
            this.handleIncomingRaw(data.viewportJson, 'cloud');
          }
        }

        // 2. Check for WebRTC Offer from sender targeting this receiverId
        if (
          typeof data.rtcOfferJson === 'string' &&
          data.rtcOfferJson.length > 2 &&
          data.rtcOfferJson !== this.lastOfferStr
        ) {
          try {
            const parsed = JSON.parse(data.rtcOfferJson);
            if (parsed && parsed.receiverId === this.receiverId && parsed.sdp) {
              this.lastOfferStr = data.rtcOfferJson;
              this.addedCandidateSet.clear();
              void this.acceptOffer(parsed.sdp);
            }
          } catch {
            // ignore
          }
        }

        // 3. Process ICE Candidates from sender
        if (
          typeof data.senderCandidatesJson === 'string' &&
          data.senderCandidatesJson.length > 2 &&
          this.pc &&
          this.pc.remoteDescription
        ) {
          try {
            const cands = JSON.parse(data.senderCandidatesJson);
            if (Array.isArray(cands)) {
              for (const c of cands) {
                const key = JSON.stringify(c);
                if (!this.addedCandidateSet.has(key)) {
                  this.addedCandidateSet.add(key);
                  void this.pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
                }
              }
            }
          } catch {
            // ignore
          }
        }
      },
      () => {}
    );
  }

  private async acceptOffer(offerSdp: RTCSessionDescriptionInit) {
    if (this.pc) {
      try {
        this.pc.close();
      } catch {
        // ignore
      }
    }
    this.localCandidates = [];
    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.pc = pc;

    pc.ondatachannel = (ev) => {
      const dc = ev.channel;
      dc.onopen = () => {
        this.isRtcConnected = true;
        this.onConnectionModeChange?.('webrtc');
      };
      dc.onclose = () => {
        this.isRtcConnected = false;
        this.onConnectionModeChange?.('cloud');
      };
      dc.onmessage = (msgEv) => {
        if (typeof msgEv.data === 'string') {
          this.handleIncomingRaw(msgEv.data, 'webrtc', dc);
        }
      };
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.localCandidates.push(ev.candidate.toJSON());
        if (this.candidateFlushTimer === null) {
          this.candidateFlushTimer = window.setTimeout(() => {
            this.candidateFlushTimer = null;
            void setDoc(
              doc(db, 'live_rooms', this.roomId),
              {
                roomId: this.roomId,
                receiverCandidatesJson: JSON.stringify(this.localCandidates.slice(-35)),
                updatedAt: new Date().toISOString(),
              },
              { merge: true }
            ).catch(() => {});
          }, 80);
        }
      }
    };

    try {
      await pc.setRemoteDescription(new RTCSessionDescription(offerSdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await setDoc(
        doc(db, 'live_rooms', this.roomId),
        {
          roomId: this.roomId,
          receiverId: this.receiverId,
          rtcAnswerJson: JSON.stringify({
            receiverId: this.receiverId,
            sdp: pc.localDescription,
          }),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch {
      // ignore
    }
  }

  public destroy() {
    if (this.candidateFlushTimer !== null) window.clearTimeout(this.candidateFlushTimer);
    this.unsubFirestore?.();
    try {
      this.pc?.close();
    } catch {
      // ignore
    }
  }
}
