import { deflateRawSync } from "node:zlib";

/** Made-up sliced files for the tests, with only the parts of Bambu Studio's files that are read. */

type Filament = { type?: string; color?: string; grams: string };
type Plate = { index?: number; seconds: number | string; objects?: string[]; filaments: Filament[] };

const plateXml = ({ index = 1, seconds, objects = ["hook.stl"], filaments }: Plate) => `<plate>
    <metadata key="index" value="${index}"/>
    <metadata key="prediction" value="${seconds}"/>
    ${objects.map((name) => `<object identify_id="1" name="${name}" skipped="false" />`).join("\n")}
    ${filaments.map((f, i) => `<filament id="${i + 1}" type="${f.type ?? "PLA"}" color="${f.color ?? "#00AE42"}" used_m="1.00" used_g="${f.grams}" />`).join("\n")}
  </plate>`;
export const sliceInfo = (...plates: Plate[]) => `<?xml version="1.0" encoding="UTF-8"?>\n<config>\n<header/>\n${plates.map(plateXml).join("\n")}\n</config>`;

/** A zip file. */
export function zip(parts: Record<string, string | Buffer>, { packed = true, comment = "" } = {}) {
  const files: Buffer[] = [], list: Buffer[] = [];
  let at = 0;
  for (const [name, content] of Object.entries(parts)) {
    const raw = Buffer.from(content), data = packed ? deflateRawSync(raw) : raw, title = Buffer.from(name);
    const head = Buffer.alloc(30), entry = Buffer.alloc(46);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(packed ? 8 : 0, 8);
    head.writeUInt32LE(data.length, 18);
    head.writeUInt32LE(raw.length, 22);
    head.writeUInt16LE(title.length, 26);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(packed ? 8 : 0, 10);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt32LE(raw.length, 24);
    entry.writeUInt16LE(title.length, 28);
    entry.writeUInt32LE(at, 42);
    files.push(head, title, data);
    list.push(entry, title);
    at += head.length + title.length + data.length;
  }
  const names = Buffer.concat(list), end = Buffer.alloc(22), note = Buffer.from(comment);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(list.length / 2, 8);
  end.writeUInt16LE(list.length / 2, 10);
  end.writeUInt32LE(names.length, 12);
  end.writeUInt32LE(at, 16);
  end.writeUInt16LE(note.length, 20);
  return Buffer.concat([...files, names, end, note]);
}
export const sliced = (...plates: Plate[]) => zip({ "3D/3dmodel.model": "<model/>", "Metadata/plate_1.gcode": "G1 X1\n", "Metadata/slice_info.config": sliceInfo(...plates) });
export const unsliced = () => zip({ "3D/3dmodel.model": "<model/>", "Metadata/slice_info.config": sliceInfo() });

/** Bambu Studio's plain G-code. `used` says which of the project's filaments the weights belong to. */
export const gcode = ({ time, weights, used, types, colors }: { time: string; weights: string; used: string; types: string; colors: string }) => `; HEADER_BLOCK_START
; BambuStudio 02.09.02.65
; model printing time: 2m 40s; total estimated time: ${time}
; total layer number: 31
; total filament length [mm] : 104.66
; total filament weight [g] : ${weights}
; filament: ${used}
; HEADER_BLOCK_END

; CONFIG_BLOCK_START
; default_filament_colour = ""
; filament_colour = ${colors}
; filament_type = ${types}
; CONFIG_BLOCK_END
G1 X1 Y1
`;
export const curaGcode = ";FLAVOR:Marlin\n;TIME:1508\n;Filament used: 0.481846m\n;Generated with Cura_SteamEngine 5.3.1\nG28\n";
