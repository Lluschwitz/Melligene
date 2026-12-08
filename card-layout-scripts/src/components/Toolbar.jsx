export function Toolbar({
  sheetId,
  onSheetIdChange,
  tab,
  tabs,
  onTabChange,
  search,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  edgeCase,
  onEdgeCase,
  onSync,
  onSave,
  saving,
  saveMsg,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onReset,
  onExport,
  index,
  total,
  onPrev,
  onNext,
  loading,
  error,
}) {
  return (
    <header className="toolbar">
      <div className="toolbar-row">
        <strong className="toolbar-brand">Card Layout Designer</strong>

        <button type="button" onClick={onSync} disabled={loading}>
          {loading ? 'Syncing…' : 'Sync from Google Sheets'}
        </button>

        <label className="toolbar-field">
          Sheet ID
          <input
            type="text"
            value={sheetId}
            onChange={e => onSheetIdChange(e.target.value)}
            style={{ width: 220 }}
          />
        </label>

        <label className="toolbar-field">
          Tab
          <select value={tab} onChange={e => onTabChange(e.target.value)}>
            {(tabs || []).map(t => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>

        <label className="toolbar-field">
          Search
          <input
            type="search"
            placeholder="id / text…"
            value={search}
            onChange={e => onSearchChange(e.target.value)}
          />
        </label>

        <label className="toolbar-field">
          Type
          <select value={typeFilter} onChange={e => onTypeFilterChange(e.target.value)}>
            <option value="">All</option>
            <option value="Instant">Instant</option>
            <option value="Passive">Passive</option>
            <option value="Income">Income</option>
            <option value="Quest">Quest</option>
            <option value="Bounty">Bounty</option>
            <option value="Final Feast">Final Feast</option>
            <option value="Role">Role</option>
            <option value="Action">Action</option>
          </select>
        </label>

        <label className="toolbar-field">
          Edge cases
          <select
            value={edgeCase}
            onChange={e => onEdgeCase(e.target.value)}
          >
            <option value="">—</option>
            <option value="no-req">No Requirement</option>
            <option value="2-tags">2 Tags</option>
            <option value="has-rj">Has Royal Jelly</option>
            <option value="long-effect">Long Effect Text</option>
          </select>
        </label>
      </div>

      <div className="toolbar-row">
        <button type="button" onClick={onSave} disabled={saving}>
          {saving ? 'Saving…' : 'Save Layout'}
        </button>
        {saveMsg ? <span className="toolbar-msg">{saveMsg}</span> : null}

        <button type="button" onClick={onUndo} disabled={!canUndo}>
          Undo
        </button>
        <button type="button" onClick={onRedo} disabled={!canRedo}>
          Redo
        </button>
        <button type="button" onClick={onReset}>
          Reset
        </button>
        <button type="button" className="btn-primary" onClick={onExport}>
          Export
        </button>

        <div className="toolbar-nav">
          <button type="button" onClick={onPrev} disabled={index <= 0}>
            ← Prev
          </button>
          <span className="toolbar-index">
            {total ? index + 1 : 0} / {total}
          </span>
          <button type="button" onClick={onNext} disabled={index >= total - 1}>
            Next →
          </button>
        </div>

        {error ? <span className="toolbar-error">{error}</span> : null}
      </div>
    </header>
  );
}
