export function TriesStepper({
  value,
  onChange,
  id,
  min = 1,
  max = 200,
}: {
  value: number;
  onChange: (n: number) => void;
  id?: string;
  min?: number;
  max?: number;
}) {
  const set = (n: number) => onChange(Math.min(max, Math.max(min, n)));
  return (
    <div className="inline-flex items-center rounded-xl border border-stone-300 bg-white">
      <button
        type="button"
        aria-label="Fewer tries"
        className="h-10 w-10 rounded-l-xl text-lg font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-40"
        onClick={() => set(value - 1)}
        disabled={value <= min}
      >
        −
      </button>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={(e) => set(Number(e.target.value) || min)}
        className="h-10 w-14 border-x border-stone-300 text-center text-base font-semibold tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button
        type="button"
        aria-label="More tries"
        className="h-10 w-10 rounded-r-xl text-lg font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-40"
        onClick={() => set(value + 1)}
        disabled={value >= max}
      >
        +
      </button>
    </div>
  );
}
