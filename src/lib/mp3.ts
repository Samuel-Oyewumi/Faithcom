// MP3 encoder for "Download MP3": LAME compiled to WebAssembly, loaded only when a download starts.

const CHUNK = 1152 * 8; // samples per step (1152 = one MP3 frame)
const YIELD_MS = 40; // hand control back to the page this often so it never freezes

/** Encode 1 or 2 planar float channels (-1..1) to MP3. `onProgress` receives 0..1. */
export async function encodeMp3(
  channels: Float32Array[],
  sampleRate: number,
  kbps: 96 | 128 | 192 = 128,
  onProgress?: (fraction: number) => void,
): Promise<Uint8Array<ArrayBuffer>[]> {
  if (channels.length < 1 || channels.length > 2) throw new Error('encodeMp3: expected 1 or 2 channels');
  const { createMp3Encoder } = await import('wasm-media-encoders');
  const encoder = await createMp3Encoder();
  encoder.configure({ sampleRate, channels: channels.length as 1 | 2, bitrate: kbps });

  const total = channels[0].length;
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  const keep = (data: Uint8Array) => {
    if (data.length > 0) chunks.push(new Uint8Array(data)); // copy: the encoder reuses its buffer
  };

  let lastYield = Date.now();
  for (let at = 0; at < total; at += CHUNK) {
    const end = Math.min(at + CHUNK, total);
    keep(encoder.encode(channels.map((c) => c.subarray(at, end))));
    if (Date.now() - lastYield > YIELD_MS) {
      onProgress?.(end / total);
      await new Promise((resolve) => setTimeout(resolve, 0));
      lastYield = Date.now();
    }
  }
  keep(encoder.finalize());
  onProgress?.(1);
  return chunks;
}
