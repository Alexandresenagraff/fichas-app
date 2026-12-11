export type NotificationSoundType =
  | "new-art"
  | "change-request"
  | "art-approved"
  | "urgent";

export interface NotificationSoundEvent {
  type: NotificationSoundType;
  notificationId: string;
  designer?: string;
  vendedor?: string;
}

export interface NotificationSoundAudience {
  role: "designer" | "vendedor";
  name?: string;
}

const NOTIFICATION_SOUNDS_ENABLED_KEY = "notificationSoundsEnabled";
const PLAYED_NOTIFICATION_SOUNDS_KEY = "playedNotificationSounds";
const MAX_SAVED_NOTIFICATIONS = 500;

const defaultSoundPaths: Record<NotificationSoundType, string> = {
  "new-art": "/sounds/new-art.mp3",
  "change-request": "/sounds/change-request.mp3",
  "art-approved": "/sounds/art-approved.mp3",
  urgent: "/sounds/urgent.mp3",
};

// Futuramente, basta configurar um arquivo por designer e tipo aqui — sem alterar quem dispara os sons.
const designerSoundPaths: Partial<
  Record<string, Partial<Record<NotificationSoundType, string>>>
> = {};

let audioContext: AudioContext | undefined;

function getAudioContext() {
  if (typeof window === "undefined") return undefined;
  audioContext ??= new AudioContext();
  return audioContext;
}

function playFallbackTone(type: NotificationSoundType) {
  const context = getAudioContext();
  if (!context) return;

  const frequencies: Record<NotificationSoundType, number> = {
    "new-art": 660,
    "change-request": 440,
    "art-approved": 880,
    urgent: 740,
  };
  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.frequency.value = frequencies[type];
  oscillator.type = type === "urgent" ? "square" : "sine";
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.15, context.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.26);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.28);
}

function normalizarDesigner(designer?: string) {
  return designer
    ?.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

export function shouldPlayNotificationSound(
  event: NotificationSoundEvent,
  audience?: NotificationSoundAudience
) {
  if (!audience?.name) return true;

  const destinatario = audience.role === "designer" ? event.designer : event.vendedor;
  return normalizarDesigner(destinatario) === normalizarDesigner(audience.name);
}

function getPlayedNotificationIds(): string[] {
  if (typeof window === "undefined") return [];

  try {
    const saved = localStorage.getItem(PLAYED_NOTIFICATION_SOUNDS_KEY);
    const parsed: unknown = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function savePlayedNotificationId(notificationId: string) {
  const ids = getPlayedNotificationIds();
  if (ids.includes(notificationId)) return false;

  localStorage.setItem(
    PLAYED_NOTIFICATION_SOUNDS_KEY,
    JSON.stringify([...ids, notificationId].slice(-MAX_SAVED_NOTIFICATIONS))
  );
  return true;
}

function getSoundPath(type: NotificationSoundType, designer?: string) {
  const designerKey = normalizarDesigner(designer);
  return (designerKey && designerSoundPaths[designerKey]?.[type]) || defaultSoundPaths[type];
}

export function areNotificationSoundsEnabled() {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(NOTIFICATION_SOUNDS_ENABLED_KEY) !== "false";
}

export function setNotificationSoundsEnabled(enabled: boolean) {
  if (typeof window === "undefined") return;
  localStorage.setItem(NOTIFICATION_SOUNDS_ENABLED_KEY, String(enabled));
}

export function primeNotificationSounds() {
  if (typeof window === "undefined" || !areNotificationSoundsEnabled()) return;

  void getAudioContext()?.resume().catch(() => undefined);
  const audio = new Audio(defaultSoundPaths["new-art"]);
  audio.muted = true;
  void audio.play().then(() => {
    audio.pause();
    audio.currentTime = 0;
  }).catch(() => undefined);
}

export function prepararSireneExtrema() {
  if (typeof window === "undefined" || !areNotificationSoundsEnabled()) return;
  try {
    void getAudioContext()?.resume().catch(() => undefined);
  } catch {
    // Alguns navegadores não permitem áudio até uma interação do usuário.
  }
}

export async function tocarBipRecado(): Promise<void> {
  if (typeof window === "undefined" || !areNotificationSoundsEnabled()) return;
  try {
    const context = getAudioContext();
    if (!context || context.state !== "running") return;
    const inicio = context.currentTime;
    const oscillator = context.createOscillator();
    const ganho = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(740, inicio);
    ganho.gain.setValueAtTime(0.0001, inicio);
    ganho.gain.exponentialRampToValueAtTime(0.12, inicio + 0.02);
    ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.25);
    oscillator.connect(ganho);
    ganho.connect(context.destination);
    oscillator.start(inicio);
    oscillator.stop(inicio + 0.26);
    oscillator.onended = () => { oscillator.disconnect(); ganho.disconnect(); };
  } catch {
    // O navegador pode bloquear o áudio até o usuário interagir com a página.
  }
}

export async function tocarSireneExtrema(fichaId: string, deduplicar = true): Promise<boolean> {
  if (typeof window === "undefined" || !areNotificationSoundsEnabled()) return false;
  try {
    const context = getAudioContext();
    if (!context) return false;
    if (context.state !== "running") await context.resume();
    if (context.state !== "running") return false;
    if (deduplicar && !savePlayedNotificationId(`${fichaId}:urgencia-extrema`)) return false;

    const inicio = context.currentTime;
    const oscillator = context.createOscillator();
    const ganho = context.createGain();
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(700, inicio);
    oscillator.frequency.linearRampToValueAtTime(1050, inicio + 0.375);
    oscillator.frequency.linearRampToValueAtTime(700, inicio + 0.75);
    oscillator.frequency.linearRampToValueAtTime(1050, inicio + 1.125);
    oscillator.frequency.linearRampToValueAtTime(700, inicio + 1.5);
    ganho.gain.setValueAtTime(0.0001, inicio);
    ganho.gain.exponentialRampToValueAtTime(0.2, inicio + 0.04);
    ganho.gain.setValueAtTime(0.2, inicio + 1.4);
    ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + 1.5);
    oscillator.connect(ganho);
    ganho.connect(context.destination);
    oscillator.start(inicio);
    oscillator.stop(inicio + 1.5);
    oscillator.onended = () => { oscillator.disconnect(); ganho.disconnect(); };
    return true;
  } catch (error) {
    console.error("Não foi possível reproduzir a sirene:", error);
    return false;
  }
}

export function playNotificationSound({ type, notificationId, designer }: NotificationSoundEvent) {
  if (typeof window === "undefined" || !areNotificationSoundsEnabled()) return;
  if (!savePlayedNotificationId(notificationId)) return;

  const audio = new Audio(getSoundPath(type, designer));
  audio.preload = "auto";
  let fallbackPlayed = false;
  const playFallbackOnce = () => {
    if (fallbackPlayed) return;
    fallbackPlayed = true;
    playFallbackTone(type);
  };

  audio.addEventListener("error", playFallbackOnce, { once: true });
  void audio.play().catch(playFallbackOnce);
}
