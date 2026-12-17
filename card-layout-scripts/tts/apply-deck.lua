-- TTS deck pipeline, step 3: rebuild one deck from the manifest.
-- scripts/tts-apply.js prepends `local DATA = [==[ ...json... ]==]` and appends
-- `return applyDeck(JSON.decode(DATA))`. Run the result with tts_lua_run (Global).
--
-- Keeps everything about the live deck except its cards: name, position, rotation,
-- scale, lock, tags, deck script and state, back image, sideways layout. Every card is
-- rebuilt from the first live card as a template (tags, tooltip script, sideways),
-- with its new face sheet, slot and description from the sheet.

local function deepCopy(t)
  if type(t) ~= "table" then return t end
  local out = {}
  for k, v in pairs(t) do out[k] = deepCopy(v) end
  return out
end

-- Highest CustomDeck key in use anywhere (including inside containers)
local function maxDeckKey()
  local maxKey = 0
  local function walk(d)
    if d.CustomDeck then
      for k in pairs(d.CustomDeck) do
        local n = tonumber(k)
        if n and n > maxKey then maxKey = n end
      end
    end
    if d.ContainedObjects then for _, c in ipairs(d.ContainedObjects) do walk(c) end end
    if d.States then for _, s in pairs(d.States) do walk(s) end end
  end
  for _, o in ipairs(getAllObjects()) do walk(o.getData()) end
  return maxKey
end

function applyDeck(M)
  -- Find exactly one live deck with this name
  local found = {}
  for _, o in ipairs(getAllObjects()) do
    if o.type == "Deck" and o.getName() == M.deckName then table.insert(found, o) end
  end
  if #found ~= 1 then
    return { ok = false, error = "Expected 1 deck named '" .. M.deckName .. "', found " .. #found }
  end
  local old = found[1]
  local d = old.getData()

  -- Settings to carry over from the live deck
  local template = deepCopy(d.ContainedObjects[1])
  local oldSheet
  for _, v in pairs(d.CustomDeck) do oldSheet = v break end

  -- One fresh CustomDeck key per new sheet
  local base = maxDeckKey() + 1
  local customDeck = {}
  for i, s in ipairs(M.sheets) do
    if not s.url or s.url == "" then
      return { ok = false, error = "Sheet " .. i .. " has no uploaded URL" }
    end
    customDeck[base + i - 1] = {
      FaceURL = s.url,
      BackURL = oldSheet.BackURL,
      NumWidth = s.cols,
      NumHeight = s.rows,
      BackIsHidden = oldSheet.BackIsHidden,
      UniqueBack = oldSheet.UniqueBack,
      Type = oldSheet.Type,
    }
  end

  local contained, deckIds = {}, {}
  for i, c in ipairs(M.cards) do
    local key = base + c.sheet
    local card = deepCopy(template)
    card.GUID = nil
    card.CardID = key * 100 + c.slot
    card.CustomDeck = { [key] = customDeck[key] }
    card.Description = c.description
    contained[i] = card
    deckIds[i] = card.CardID
  end

  d.GUID = nil
  d.ContainedObjects = contained
  d.DeckIDs = deckIds
  d.CustomDeck = customDeck

  -- Remove the old deck first and spawn a few frames later: a new deck spawned on top
  -- of the old one would merge into it. (The run's backup save holds the old deck.)
  local oldGuid = old.guid
  old.destruct()
  Wait.frames(function()
    spawnObjectData({
      data = d,
      callback_function = function(spawned)
        broadcastToAll("Updated deck: " .. M.deckName .. " (" .. #contained .. " cards)", { 0.6, 1, 0.6 })
      end,
    })
  end, 3)
  return { ok = true, deckName = M.deckName, cards = #contained, sheets = #M.sheets, firstKey = base, oldGuid = oldGuid }
end
