import { Capacitor, registerPlugin } from '@capacitor/core';

export interface DiscoveredPrinter { name: string; ip: string; port: number; model?: string }

export interface ThermalPrinterPlugin {
  discover(opts: { timeoutMs: number }): Promise<{ printers: DiscoveredPrinter[] }>;
  testConnection(opts: { ip: string; port: number; timeoutMs: number }): Promise<{ ok: boolean; error?: string }>;
  printRaw(opts: { ip: string; port: number; dataBase64: string }): Promise<{ ok: boolean; error?: string }>;
}

const ThermalPrinter = registerPlugin<ThermalPrinterPlugin>('ThermalPrinter');

export function getNativePrinter(): ThermalPrinterPlugin | null {
  if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) return null;
  return ThermalPrinter;
}

export function platformLabel(): string {
  if (typeof window === 'undefined') return '—';
  if (Capacitor.isNativePlatform()) return `تطبيق أصلي (${Capacitor.getPlatform()})`;
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches;
  return standalone ? 'تطبيق ويب مثبّت (PWA)' : 'متصفح الويب';
}
