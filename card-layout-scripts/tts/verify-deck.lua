-- TTS deck pipeline, step 4: check a deck against the manifest.
-- scripts/tts-apply.js writes verify-<deck>.lua with the manifest data embedded.
-- Mode "before": compare live descriptions to the new ones by Card ID (no changes made).
-- Mode "after": confirm the rebuilt deck has the right cards, order, art and descriptions.

local function cardIdOf(desc)
  return (desc or ""):match("^Card ID: %((.-)%)")
end

function verifyDeck(M, mode)
  local found = {}
  for _, o in ipairs(getAllObjects()) do
    if o.type == "Deck" and o.getName() == M.deckName then table.insert(found, o) end
  end
  if #found ~= 1 then
    return { ok = false, error = "Expected 1 deck named '" .. M.deckName .. "', found " .. #found }
  end
  local d = found[1].getData()
  local live = d.ContainedObjects
  local report = { ok = true, mode = mode, deckName = M.deckName, guid = found[1].guid,
                   liveCards = #live, sheetCards = #M.cards, problems = {} }

  local function problem(msg)
    report.ok = false
    if #report.problems < 25 then table.insert(report.problems, msg) end
  end

  if mode == "after" then
    if #live ~= #M.cards then problem("count " .. #live .. " vs sheet " .. #M.cards) end
    local urls = {}
    for _, s in ipairs(M.sheets) do urls[s.url] = true end
    for i, c in ipairs(M.cards) do
      local lc = live[i]
      if not lc then break end
      if lc.Description ~= c.description then problem("card " .. i .. " (ID " .. tostring(c.id) .. ") description differs") end
      local _, cd = next(lc.CustomDeck or {})
      if not cd or not urls[cd.FaceURL] then problem("card " .. i .. " uses an unexpected sheet") end
    end
  else
    -- before: match by Card ID, report added / removed / changed descriptions
    local liveById = {}
    for _, lc in ipairs(live) do
      local id = cardIdOf(lc.Description)
      if id then liveById[id] = lc.Description end
    end
    report.unchanged, report.changed, report.added, report.removed = 0, {}, {}, {}
    local seen = {}
    for _, c in ipairs(M.cards) do
      local id = tostring(c.id)
      seen[id] = true
      local cur = liveById[id]
      if cur == nil then table.insert(report.added, id)
      elseif cur == c.description then report.unchanged = report.unchanged + 1
      else table.insert(report.changed, { id = id, live = cur, sheet = c.description }) end
    end
    for id in pairs(liveById) do if not seen[id] then table.insert(report.removed, id) end end
    if #report.changed > 5 then
      local n = #report.changed
      for i = n, 6, -1 do report.changed[i] = nil end
      report.changedTotal = n
    end
  end
  return report
end
