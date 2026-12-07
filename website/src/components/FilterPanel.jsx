function ChipGroup({ filter, options, selected = [], onChange }) {
  const toggle = value =>
    onChange(selected.includes(value) ? selected.filter(v => v !== value) : [...selected, value]);
  const Option = filter.Option;
  return (
    <div className="chips">
      {options.map(({ value, count }) => {
        const on = selected.includes(value);
        return (
          <button
            key={value}
            type="button"
            className={`chip ${on ? 'on' : ''} ${!count && !on ? 'empty' : ''}`}
            aria-pressed={on}
            onClick={() => toggle(value)}
          >
            {Option ? <Option value={value} /> : <span>{value}</span>}
            <span className="chip-count">{count}</span>
          </button>
        );
      })}
    </div>
  );
}

function RangeInputs({ filter, bounds, value = {}, onChange }) {
  const set = (k, raw) => {
    const n = raw === '' ? null : Number(raw);
    const next = { ...value, [k]: Number.isFinite(n) ? n : null };
    onChange(next.min == null && next.max == null ? undefined : next);
  };
  const Icon = filter.Icon;
  return (
    <div className="range">
      <input
        type="number"
        inputMode="numeric"
        placeholder={String(bounds.min)}
        min={bounds.min}
        max={bounds.max}
        value={value.min ?? ''}
        onChange={e => set('min', e.target.value)}
        aria-label={`${filter.label} minimum`}
      />
      <span className="range-sep">to</span>
      <input
        type="number"
        inputMode="numeric"
        placeholder={String(bounds.max)}
        min={bounds.min}
        max={bounds.max}
        value={value.max ?? ''}
        onChange={e => set('max', e.target.value)}
        aria-label={`${filter.label} maximum`}
      />
      {Icon ? <span className="range-icon"><Icon /></span> : null}
    </div>
  );
}

function SelectInput({ filter, options, value = '', onChange }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value || undefined)} aria-label={filter.label}>
      <option value="">Any</option>
      {options.map(o => (
        <option key={o.value} value={o.value}>
          {o.label} ({o.count})
        </option>
      ))}
    </select>
  );
}

export function FilterPanel({ deck, options, state, setFilter, onClear, activeCount }) {
  return (
    <div className="filter-panel">
      <div className="filter-panel-head">
        <h2>Filters</h2>
        {activeCount > 0 && (
          <button type="button" className="link-btn" onClick={onClear}>
            Clear all
          </button>
        )}
      </div>
      {deck.filters.map(filter => {
        const opts = options[filter.key];
        if (!opts) return null;
        const value = state.f[filter.key];
        const onChange = v => setFilter(filter.key, v);
        return (
          <section key={filter.key} className="filter-group">
            <h3>{filter.label}</h3>
            {filter.kind === 'chips' && (
              <ChipGroup filter={filter} options={opts} selected={value} onChange={onChange} />
            )}
            {filter.kind === 'range' && Number.isFinite(opts.min) && (
              <RangeInputs filter={filter} bounds={opts} value={value} onChange={onChange} />
            )}
            {filter.kind === 'select' && (
              <SelectInput filter={filter} options={opts} value={value} onChange={onChange} />
            )}
          </section>
        );
      })}
    </div>
  );
}
