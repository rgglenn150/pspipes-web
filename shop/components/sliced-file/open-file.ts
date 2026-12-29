import { readGcode, readPlates, type Refusal, type SlicedFile, type SlicedPlate } from "@/shop/domain/sliced-file";

export type Opened = { ok: true; file: SlicedFile } | { ok: false; reason: Refusal };

const INFO = "Metadata/slice_info.config";
/** Bambu Studio writes what is needed at the start of a G-code file. */
const GCODE_START = 2_000_000;
/** The part that is read has a few kilobytes. A damaged file must not fill the memory. */
const MOST_UNPACKED = 20_000_000;

/** Reads the few numbers needed from a sliced file, here in the browser. The file is sent nowhere. */
export async function openSliced(file: File): Promise<Opened> {
  const read = await plates(file).catch((): Refusal => "unreadable");
  return typeof read === "string" ? { ok: false, reason: read } : { ok: true, file: { name: file.name, plates: read } };
}

async function plates(file: File): Promise<SlicedPlate[] | Refusal> {
  if (/\.(stl|step|stp|obj)$/i.test(file.name)) return "shape_only";
  if (/\.gcode$/i.test(file.name)) return readGcode(await file.slice(0, GCODE_START).text());
  if (!/\.3mf$/i.test(file.name)) return "unreadable";
  const info = await partOfZip(file, INFO);
  if (info === null) return "not_sliced";
  return info === "old_browser" ? info : readPlates(info.text);
}

const view = async (blob: Blob) => new DataView(await blob.arrayBuffer());

/** One text file from a zip, without reading the others. Null when it isn't in there. */
async function partOfZip(file: Blob, wanted: string): Promise<{ text: string } | "old_browser" | null> {
  const end = await view(file.slice(Math.max(0, file.size - 65_557)));
  let at = end.byteLength - 22;
  while (at >= 0 && end.getUint32(at, true) !== 0x06054b50) at--;
  if (at < 0) throw new Error("not a zip");
  const start = end.getUint32(at + 16, true);
  const list = await view(file.slice(start, start + end.getUint32(at + 12, true)));
  for (let entry = 0; entry < list.byteLength; ) {
    if (list.getUint32(entry, true) !== 0x02014b50) throw new Error("damaged list");
    const nameLength = list.getUint16(entry + 28, true);
    if (new TextDecoder().decode(new Uint8Array(list.buffer, entry + 46, nameLength)) === wanted) {
      const packing = list.getUint16(entry + 10, true), size = list.getUint32(entry + 20, true), from = list.getUint32(entry + 42, true);
      const head = await view(file.slice(from, from + 30));
      const data = from + 30 + head.getUint16(26, true) + head.getUint16(28, true);
      const part = file.slice(data, data + size);
      if (packing === 0) return { text: await textOf(part.stream()) };
      if (packing !== 8) throw new Error("unknown packing");
      let unpack;
      try {
        unpack = new DecompressionStream("deflate-raw");
      } catch {
        return "old_browser";
      }
      return { text: await textOf(part.stream().pipeThrough(unpack)) };
    }
    entry += 46 + nameLength + list.getUint16(entry + 30, true) + list.getUint16(entry + 32, true);
  }
  return null;
}

async function textOf(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader(), decoder = new TextDecoder();
  let text = "", size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MOST_UNPACKED) {
      await reader.cancel();
      throw new Error("too large");
    }
    text += decoder.decode(value, { stream: true });
  }
}
