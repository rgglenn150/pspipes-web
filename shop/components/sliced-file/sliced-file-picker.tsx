"use client";

import { FileUp } from "lucide-react";
import { useRef, useState } from "react";
import { Notice } from "@/shop/components/notice";
import { Button } from "@/shop/components/ui/button";
import { printed, totalOf, type Refusal, type SlicedFile } from "@/shop/domain/sliced-file";
import { formatDuration, formatGrams } from "@/shop/domain/units";
import { openSliced } from "./open-file";

/** The file the form was filled in from, and which of its plates. */
export type ChosenFile = { file: SlicedFile; plates: number[] };

const EXPORT = "In Bambu Studio, slice it, then choose the arrow beside Print plate and “Export plate sliced file”.";
const REFUSED: Record<Refusal, string> = {
  shape_only: `only holds the shape, not grams or time. ${EXPORT}`,
  not_sliced: `isn't sliced yet, so it has no grams or time. ${EXPORT}`,
  other_slicer: "isn't from Bambu Studio, so its grams can't be read. Please type the numbers.",
  unreadable: "can't be read. Export it again from Bambu Studio, or type the numbers.",
  old_browser: "can't be opened by this browser. Update the browser, or type the numbers.",
};

type Props = {
  value: ChosenFile | null;
  /** Also called when other plates are ticked. */
  onChange: (value: ChosenFile) => void;
  /** Shown once a plate is chosen. */
  children?: React.ReactNode;
};

/** Chooses a sliced file and shows what is in it. The file is read here and stays on this device. */
export function SlicedFilePicker({ value, onChange, children }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(0);
  const [reading, setReading] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);

  async function choose(file: File) {
    const mine = ++latest.current;
    setReading(true);
    setRefused(null);
    const opened = await openSliced(file);
    if (mine !== latest.current) return; // another file was chosen meanwhile
    setReading(false);
    if (!opened.ok) return setRefused(`${file.name} ${REFUSED[opened.reason]}`);
    onChange({ file: opened.file, plates: opened.file.plates.length === 1 ? [opened.file.plates[0]!.plate] : [] });
  }

  const total = value && value.plates.length > 0 ? totalOf(value.file.plates, value.plates) : null;
  return (
    <div className="grid gap-3 rounded-md border border-dashed p-3">
      <input
        ref={input} type="file" accept=".3mf,.gcode" aria-label="Sliced file" className="sr-only" tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ""; // so the same file can be chosen again
          if (file) void choose(file);
        }}
      />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
          <FileUp aria-hidden /> {value ? "Choose another file" : "Fill in from a sliced file"}
        </Button>
        <p className="text-xs text-muted-foreground" role="status">{reading ? "Reading…" : ".gcode.3mf or .gcode from Bambu Studio. The file stays on this device."}</p>
      </div>
      {refused && <Notice kind="error">{refused}</Notice>}
      {value && (
        <div role="group" aria-label="From the sliced file" className="grid gap-3 text-sm">
          <p className="font-medium wrap-anywhere">{value.file.name}</p>
          {value.file.plates.length > 1 && (
            <fieldset className="grid gap-1.5">
              <legend className="mb-1">This file has several plates. Which ones?</legend>
              {value.file.plates.map(({ plate, seconds, filaments }) => (
                <label key={plate} className="flex items-center gap-2">
                  <input
                    type="checkbox" className="size-4 accent-primary" checked={value.plates.includes(plate)}
                    onChange={(event) => onChange({ ...value, plates: event.target.checked ? [...value.plates, plate] : value.plates.filter((p) => p !== plate) })}
                  />
                  Plate {plate}: {formatGrams(printed.grams(filaments.reduce((sum, f) => sum + f.weight, 0)))}, {formatDuration(printed.minutes(seconds))}
                </label>
              ))}
            </fieldset>
          )}
          {total && (
            <>
              <div className="grid gap-1">
                <p>Whole file: {formatGrams(printed.grams(total.filaments.reduce((sum, f) => sum + f.weight, 0)))}, {formatDuration(printed.minutes(total.seconds))}</p>
                <ul aria-label="Filaments in the file" className="grid gap-1 text-muted-foreground">
                  {total.filaments.map((f, i) => (
                    <li key={i} className="flex items-center gap-2">
                      {/^#[0-9a-f]{6}/i.test(f.color) && <span aria-hidden className="size-3.5 shrink-0 rounded-full border" style={{ background: f.color.slice(0, 7) }} />}
                      <span className="min-w-0 wrap-anywhere">{f.material} {f.color}: {formatGrams(printed.grams(f.weight))}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {children}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** Says which filament still needs a spool. */
export function MissingSpools({ from, spoolIds }: { from: ChosenFile; spoolIds: readonly string[] }) {
  const open = totalOf(from.file.plates, from.plates).filaments.filter((_, i) => spoolIds[i] === "");
  return open.length > 0 && <Notice kind="warning">Pick the spool for {open.map((f) => `${f.material} ${f.color}`.trim()).join(" and ")}. It couldn&apos;t be picked for you, because no spool or more than one fits.</Notice>;
}
