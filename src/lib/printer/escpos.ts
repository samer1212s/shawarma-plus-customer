// Minimal ESC/POS encoder. Arabic is sent as a raster image (GS v 0) because Arabic
// code-page support (CP864/CP1256) and glyph shaping vary between printer firmwares.
const ESC = 0x1b;
const GS = 0x1d;

export class EscPos {
  private bytes: number[] = [];
  init() { this.bytes.push(ESC, 0x40); return this; }
  feed(n = 3) { this.bytes.push(ESC, 0x64, n); return this; }
  /** Common ESC/POS buzzer command (support depends on printer firmware). */
  beep(times = 3, duration = 2) { this.bytes.push(ESC, 0x42, Math.max(1, Math.min(9, times)), Math.max(1, Math.min(9, duration))); return this; }
  cut() { this.bytes.push(GS, 0x56, 0x42, 0x00); return this; }
  align(a: 0 | 1 | 2) { this.bytes.push(ESC, 0x61, a); return this; }
  /** ASCII-only text (used for the connection test page). */
  text(t: string) { for (const ch of t) this.bytes.push(ch.charCodeAt(0) & 0x7f); this.bytes.push(0x0a); return this; }
  /** Raster bit image from RGBA pixels, thresholded to black/white. */
  raster(data: Uint8ClampedArray, width: number, height: number) {
    const wb = Math.ceil(width / 8);
    this.bytes.push(GS, 0x76, 0x30, 0x00, wb & 0xff, (wb >> 8) & 0xff, height & 0xff, (height >> 8) & 0xff);
    for (let y = 0; y < height; y++) {
      for (let xb = 0; xb < wb; xb++) {
        let b = 0;
        for (let bit = 0; bit < 8; bit++) {
          const x = xb * 8 + bit;
          if (x < width) {
            const i = (y * width + x) * 4;
            const lum = 0.299 * (data[i] ?? 255) + 0.587 * (data[i + 1] ?? 255) + 0.114 * (data[i + 2] ?? 255);
            // A slightly higher cutoff turns gray/anti-aliased logo and text edges into solid black on thermal paper.
            // This increases apparent black density while keeping white lettering crisp.
            if (lum < 172) b |= 0x80 >> bit;
          }
        }
        this.bytes.push(b);
      }
    }
    return this;
  }
  build() { return new Uint8Array(this.bytes); }
}

export function canvasToEscPos(canvas: HTMLCanvasElement, copies = 1): Uint8Array {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const p = new EscPos().init();
  for (let c = 0; c < copies; c++) p.align(1).raster(img.data, canvas.width, canvas.height).feed(2).beep(3, 2).feed(2).cut();
  return p.build();
}

export function testPageEscPos(name: string): Uint8Array {
  return new EscPos().init().align(1).text("*** PRINTER TEST ***").text(name.replace(/[^\x20-\x7e]/g, "") || "Kitchen printer").text("ESC/POS over TCP 9100").text("OK").feed(2).beep(3, 2).feed(2).cut().build();
}

export function toBase64(bytes: Uint8Array) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
