import { useCallback, useState } from 'react';

const COLLAPSE_KEY = 'melligene-filter-collapsed';

function loadCollapsed() {
  try {
    const raw = localStorage.getItem(COLLAPSE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function saveCollapsed(set) {
  localStorage.setItem(COLLAPSE_KEY, JSON.stringify([...set]));
}

function isActive(filter, value) {
  if (value == null) return false;
  if (filter.kind === 'chips') return value.length > 0;
  if (filter.kind === 'range') return value.min != null || value.max != null;
  return value !== '';
}

function activeSummary(filter, value) {
  if (!isActive(filter, value)) return 0;
  if (filter.kind === 'chips') return value.length;
  if (filter.kind === 'range') {
    const parts = [];
    if (value.min != null) parts.push(`≥${value.min}`);
    if (value.max != null) parts.push(`≤${value.max}`);
    return parts.join(' ');
  }
  const opt = filter.options?.find(o => o.value === value);
  return opt?.label || 1;
}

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

function FilterGroup({ filter, options, value, onChange, collapsed, onToggle }) {
  const summary = activeSummary(filter, value);
  const open = !collapsed;
  return (
    <section className={`filter-group ${open ? '' : 'collapsed'}`}>
      <button
        type="button"
        className="filter-group-toggle"
        aria-expanded={open}
        onClick={onToggle}
      >
        <span className="filter-group-chevron" aria-hidden="true">
          {open ? '▾' : '▸'}
        </span>
        <span className="filter-group-label">{filter.label}</span>
        {summary ? <span className="filter-group-badge">{summary}</span> : null}
      </button>
      {open && (
        <div className="filter-group-body">
          {filter.kind === 'chips' && (
            <ChipGroup filter={filter} options={options} selected={value} onChange={onChange} />
          )}
          {filter.kind === 'range' && Number.isFinite(options.min) && (
            <RangeInputs filter={filter} bounds={options} value={value} onChange={onChange} />
          )}
          {filter.kind === 'select' && (
            <SelectInput filter={filter} options={options} value={value} onChange={onChange} />
          )}
        </div>
      )}
    </section>
  );
}

export function FilterPanel({ deck, options, state, setFilter, onClear, activeCount }) {
  const [collapsed, setCollapsed] = useState(loadCollapsed);

  const toggle = useCallback(key => {
    setCollapsed(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      saveCollapsed(next);
      return next;
    });
  }, []);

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
        return (
          <FilterGroup
            key={filter.key}
            filter={filter}
            options={opts}
            value={state.f[filter.key]}
            onChange={v => setFilter(filter.key, v)}
            collapsed={collapsed.has(filter.key)}
            onToggle={() => toggle(filter.key)}
          />
        );
      })}
    </div>
  );
}
