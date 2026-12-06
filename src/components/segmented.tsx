"use client";

/** Prepínač ako v návrhu (Nájom | 80/20 | …) – pod kapotou radio buttony, funguje aj bez JS. */
export function Segmented<T extends string>({
  name,
  legend,
  options,
  value,
  onChange,
}: {
  name: string;
  legend: string;
  options: { value: T; label: string }[];
  value: T | null | undefined;
  onChange?: (v: T) => void;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className="label mb-1.5">{legend}</legend>
      <div className="flex flex-wrap gap-1 rounded-xl bg-papier-2 p-1">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-[9px] px-3 text-sm font-medium whitespace-nowrap text-ink-2 has-[:checked]:bg-noc has-[:checked]:font-semibold has-[:checked]:text-papier has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-kobalt"
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              defaultChecked={value === o.value}
              onChange={() => onChange?.(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
