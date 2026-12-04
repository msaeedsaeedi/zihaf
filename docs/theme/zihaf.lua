--[[
zihaf.lua -- maps plain Markdown onto the document theme (theme/zihaf.typ).

Authors write ordinary Markdown; this filter adds the house style by emitting
calls to the theme's functions:

  Markdown                                   Typst (theme/zihaf.typ)
  ----------------------------------------   ----------------------------------
  FR-TAQ-01, ADR-024, R-CRW-010 (plain)      #zid  styled ID
  Urdu text (plain)                          #zurn Naskh; "·" is a syllable dot
  [نقش فریادی]{.ur}                          #zur  Nastaliq (verse)
  `=-==`{.wt}                                #zwt  weight string
  `code`                                     #zcode
  [Must]{.badge}, [Accepted]{.badge}, …      #zbadge
  [@R10]                                     #zcite, a link to the references
  **Lifecycle.** text (top-level paragraph)  #zpara run-in heading
  ::: {.keybox|.notebox|.warnbox title=…}    #zbox
  ::: {.steps title=…} + numbered list       #zsteps numbered procedure
  pipe table                                 Pandoc's table, styled by the theme;
                                             widths from the dash counts
  | **Group** |  |  | (row)                   one cell spanning the row (#zgroup)
  ::: verse                                  #zverse one centred line of Nastaliq
  ::: references + definition list           #zrefs / #zref, targets of [@R1]
  ::: {#adr-index}                           summary table + every adr/*.md (#zadr)
  ::: {#contents}                            #zoutline, the contents
  ![](../figures/name.tex) in a figure div   that diagram's page of .cache/figures.pdf

Term lists, headings and unnumbered sections are Pandoc's own; the theme
styles them. Content stays in the AST wherever possible (only the markup
around it is raw), so Quarto still resolves @sec-… cross-references inside
boxes, lists and tables. Other formats get the Markdown unchanged.
]]

if not FORMAT:match('typst') then return {} end

local RawI = function(s) return pandoc.RawInline('typst', s) end
local RawB = function(s) return pandoc.RawBlock('typst', s) end

-- A Typst string literal.
local function q(s) return '"' .. s:gsub('\\', '\\\\'):gsub('"', '\\"') .. '"' end
-- A Typst call in markup; the semicolon ends it, so "ADR-017." is not a field access.
local function call(name, ...)
  local args = {}
  for k, a in ipairs({...}) do args[k] = q(a) end
  return RawI('#' .. name .. '(' .. table.concat(args, ', ') .. ');')
end

local TEXTWIDTH_MM = 156   -- A4 less 27 mm margins

local function project_dir()
  return (quarto and quarto.project and quarto.project.directory) or '.'
end

-- Typst cannot run TikZ: build.sh renders figures/*.tex, in byte order, to one
-- PDF (theme/figures.tex), so a figure's page is its place in that order.
local FIGURE_PAGE = {}
do
  local names = {}
  for _, f in ipairs(pandoc.system.list_directory(pandoc.path.join{ project_dir(), 'figures' })) do
    local name = f:match('^(.+)%.tex$')
    if name then names[#names + 1] = name end
  end
  table.sort(names)
  for k, name in ipairs(names) do FIGURE_PAGE[name] = k end
end

-- ---------------------------------------------------------------- inline notation

local ID_PREFIX = { FR = 1, QR = 1, ADR = 1, RSK = 1, WP = 1, LD = 1, OQ = 1, BM = 1, R = 1, MS = 1 }

local BADGE = { must = 'must', should = 'should', could = 'could', later = 'later',
  accepted = 'accepted', proposed = 'proposed', superseded = 'superseded',
  high = 'hi', med = 'med', medium = 'med', low = 'lo',
  verified = 'verified', unverified = 'unverified', target = 'target', tbd = 'TBD' }

-- Arabic-script code points, plus the syllable dot used inside Urdu analysis.
local function is_urdu_cp(c)
  return (c >= 0x0600 and c <= 0x06FF) or (c >= 0x0750 and c <= 0x077F)
      or (c >= 0x08A0 and c <= 0x08FF) or (c >= 0xFB50 and c <= 0xFDFF)
      or (c >= 0xFE70 and c <= 0xFEFF) or c == 0x200C or c == 0x00B7
end
local function has_urdu(s)
  for _, c in utf8.codes(s) do if c ~= 0x00B7 and is_urdu_cp(c) then return true end end
  return false
end

-- Split a string into runs of Urdu and non-Urdu text ("ي/ی" -> ي, /, ی).
-- The syllable dot counts as Urdu only inside an Urdu run.
local function segments(s)
  local segs, cur, cur_u = {}, {}, nil
  for _, c in utf8.codes(s) do
    local u = is_urdu_cp(c)
    if c == 0x00B7 then u = (cur_u == true) end
    if cur_u ~= nil and u ~= cur_u then
      segs[#segs + 1] = { u = cur_u, t = table.concat(cur) }
      cur = {}
    end
    cur_u = u
    cur[#cur + 1] = utf8.char(c)
  end
  if #cur > 0 then segs[#segs + 1] = { u = cur_u, t = table.concat(cur) } end
  return segs
end

local inline_notation = {
  Code = function(el)
    if el.classes:includes('wt') then return call('zwt', el.text) end
    if #el.classes == 0 then return call('zcode', el.text) end
  end,

  Span = function(el)
    local text = pandoc.utils.stringify(el)
    if el.classes:includes('badge') then
      local m = BADGE[text:lower()]
      return m and call('zbadge', m) or RawI('#zbadge("TBD", label: ' .. q(text) .. ');')
    elseif el.classes:includes('ur') then
      return call('zur', text)
    elseif el.classes:includes('urn') then
      return call('zurn', text)
    end
  end,

  Cite = function(el)
    local out = {}
    for _, c in ipairs(el.citations) do
      if not c.id:match('^R%d+$') then return nil end
      out[#out + 1] = '#zcite("' .. c.id .. '");'
    end
    return RawI(table.concat(out))
  end,

  -- Stable IDs such as QR-07 or R-MTR-001..004, with any punctuation around them.
  Str = function(el)
    if not el.text:match('^[%g]+$') or has_urdu(el.text) then return nil end
    local pre, body, post = el.text:match('^([^%w]*)(%u[%w%.%-]*%w)(.*)$')
    if not body then return nil end
    local prefix = body:match('^(%u+)%-%w')
    if not (prefix and ID_PREFIX[prefix]) then return nil end
    local out = pandoc.Inlines{}
    if pre ~= '' then out:insert(pandoc.Str(pre)) end
    out:insert(call('zid', body))
    if post ~= '' then out:insert(pandoc.Str(post)) end
    return out
  end,

  -- A diagram: figures/name.tex, rendered by build.sh to a page of .cache/figures.pdf.
  Image = function(el)
    local fig = el.src:match('figures/([%w%-]+)%.tex$')
    if not fig then return nil end
    return RawI(string.format('#image(".cache/figures.pdf", page: %d)', FIGURE_PAGE[fig]
      or error(el.src .. ' not found')))
  end,
}

-- Group runs of Urdu words (Str Space Str …) into one #zurn so the phrase keeps
-- right-to-left word order.
local urdu_runs = {
  Inlines = function(inls)
    local pieces = {}
    for _, el in ipairs(inls) do
      if el.t == 'Str' and has_urdu(el.text) then
        for _, seg in ipairs(segments(el.text)) do
          pieces[#pieces + 1] = seg.u and { u = seg.t } or { el = pandoc.Str(seg.t) }
        end
      else
        pieces[#pieces + 1] = { el = el }
      end
    end
    local out, i = pandoc.Inlines{}, 1
    while i <= #pieces do
      local p = pieces[i]
      if p.u then
        local run = p.u
        while pieces[i + 1] and pieces[i + 1].el and pieces[i + 1].el.t == 'Space'
            and pieces[i + 2] and pieces[i + 2].u do
          run, i = run .. ' ' .. pieces[i + 2].u, i + 2
        end
        out:insert(call('zurn', run))
      else
        out:insert(p.el)
      end
      i = i + 1
    end
    return out
  end,
}

-- ---------------------------------------------------------------- blocks

-- "**Label.** text" -> label without the full stop, or nil.
local function lead_label(block)
  if (block.t ~= 'Para' and block.t ~= 'Plain') or #block.content < 1 then return nil end
  local first = block.content[1]
  if first.t ~= 'Strong' then return nil end
  local label = pandoc.utils.stringify(first)
  return label:match('^(.-)%.$')
end

local function drop_lead(block)
  local rest = pandoc.Inlines{}
  for k = 2, #block.content do rest:insert(block.content[k]) end
  if rest[1] and rest[1].t == 'Space' then rest:remove(1) end
  return rest
end

-- Column widths: the separator's dash counts give each column's share of the
-- text width, excluding cell padding (5pt a side, none at the left edge); the
-- widest column takes what is left. A group row (bold first cell, the rest
-- empty) becomes one cell spanning every column.
local function table_style(tbl)
  local n = #tbl.colspecs
  local widths, widest, fixed = {}, 1, 0
  for k, cs in ipairs(tbl.colspecs) do
    widths[k] = type(cs[2]) == 'number' and cs[2] or nil
    if widths[k] and widths[k] > (widths[widest] or 0) then widest = k end
  end
  if #widths == n then
    local pt = 1 / (TEXTWIDTH_MM * 72 / 25.4)
    for k = 1, n do
      if k ~= widest then
        widths[k] = widths[k] + (k == 1 and 5 or 10) * pt
        fixed = fixed + widths[k]
      end
    end
    widths[widest] = 1 - fixed
    for k = 1, n do tbl.colspecs[k] = { tbl.colspecs[k][1], widths[k] } end
  end
  for _, body in ipairs(tbl.bodies) do
    for _, r in ipairs(body.body) do
      local cells = r.cells
      local first = cells[1] and cells[1].contents[1]
      if first and #cells[1].contents == 1 and #first.content == 1 and first.content[1].t == 'Strong' then
        local empty = true
        for k = 2, #cells do if #cells[k].contents > 0 then empty = false end end
        if empty then
          local inl = pandoc.Inlines{ RawI('#zgroup[') }
          inl:extend(first.content[1].content)
          inl:insert(RawI(']'))
          local cell = cells[1]
          cell.contents = { pandoc.Plain(inl) }
          cell.col_span = n
          r.cells = { cell }
        end
      end
    end
  end
  return tbl
end

local BOX = { keybox = true, notebox = true, warnbox = true }

local blocks = {
  Table = table_style,

  Div = function(div)
    local c = div.classes
    local t = div.attributes.title
    local open
    for name in pairs(BOX) do
      if c:includes(name) then open = '#zbox(' .. q(name) .. (t and (', title: ' .. q(t)) or '') .. ')[' end
    end
    if c:includes('steps') then open = '#zsteps(' .. q(t or '') .. ')[' end
    if not open then return nil end
    local out = pandoc.Blocks{ RawB(open) }
    out:extend(div.content)
    out:insert(RawB(']'))
    return out
  end,
}

-- Only top-level paragraphs get a run-in heading; bold leads inside lists stay bold.
local function run_in_paragraphs(doc)
  for k, b in ipairs(doc.blocks) do
    if b.t == 'Para' then
      local label = lead_label(b)
      if label then
        local inl = pandoc.Inlines{ call('zpara', label) }
        inl:extend(drop_lead(b))
        doc.blocks[k] = pandoc.Para(inl)
      end
    end
  end
  return doc
end

-- ---------------------------------------------------------------- ADRs

local STATUS = { accepted = true, proposed = true, superseded = true }

-- Each record in adr/*.md: YAML front matter (id, title, status), then
-- paragraphs that start with a bold part name ("**Context.**").
local function read_adrs()
  local dir = pandoc.path.join{ project_dir(), 'adr' }
  local files = {}
  for _, f in ipairs(pandoc.system.list_directory(dir)) do
    if f:match('^adr%-%d+.*%.md$') then files[#files + 1] = f end
  end
  table.sort(files)
  local adrs = {}
  for _, f in ipairs(files) do
    local fh = assert(io.open(pandoc.path.join{ dir, f }, 'r'))
    local doc = pandoc.read(fh:read('a'), 'markdown')
    fh:close()
    local m = doc.meta
    local id = pandoc.utils.stringify(m.id or '')
    local status = pandoc.utils.stringify(m.status or ''):lower()
    assert(id:match('^ADR%-%d+$'), f .. ': front matter needs id: ADR-NNN')
    assert(STATUS[status], f .. ': status must be accepted, proposed or superseded')
    adrs[#adrs + 1] = { id = id, title = pandoc.utils.stringify(m.title or ''), status = status,
      blocks = doc.blocks }
  end
  return adrs
end

local function adr_blocks(adrs)
  local rows = {}
  for _, a in ipairs(adrs) do
    rows[#rows + 1] = string.format('  [#link(<%s>)[%s]], [#%s], [#zbadge("%s")],',
      a.id:lower(), a.id, q(a.title), a.status)
  end
  local out = pandoc.Blocks{ RawB('#table(columns: (18mm, 1fr, 24mm),\n'
    .. '  table.header([ADR], [Title], [Status]),\n  table.hline(),\n'
    .. table.concat(rows, '\n') .. '\n)') }
  for _, a in ipairs(adrs) do
    out:insert(RawB(string.format('#zadr(%s, %s, "%s")[#metadata(none) <%s>', q(a.id), q(a.title),
      a.status, a.id:lower())))
    for _, b in ipairs(a.blocks) do
      local label = lead_label(b)
      if label then
        local inl = pandoc.Inlines{ call('zadrpart', label) }
        inl:extend(drop_lead(b))
        out:insert(pandoc.Para(inl))
      else
        out:insert(b)
      end
    end
    out:insert(RawB(']'))
  end
  return out
end

-- Placeholder divs: the ADR index (records read from adr/) and the contents.
-- The main matter (arabic page numbers from 1) starts with the first part.
local function expand_placeholders(doc)
  local out, main = pandoc.Blocks{}, false
  for _, b in ipairs(doc.blocks) do
    if b.t == 'Div' and b.classes:includes('quarto-book-part') and not main then
      main = true
      out:insert(RawB('#pagebreak(weak: true)\n#set page(numbering: "1")\n#counter(page).update(1)'))
      out:insert(b)
    elseif b.t == 'Div' and b.identifier == 'adr-index' then
      out:extend(adr_blocks(read_adrs()))
    elseif b.t == 'Div' and b.identifier == 'contents' then
      out:insert(RawB('#zoutline()'))
    else
      out:insert(b)
    end
  end
  assert(main, 'no book part found: the main matter starts with the first part')
  doc.blocks = out
  return doc
end

-- ---------------------------------------------------------------- special blocks

local special = {
  Div = function(div)
    -- ::: verse -- one centred line of Nastaliq verse.
    if div.classes:includes('verse') then
      return RawB('#zverse(' .. q(pandoc.utils.stringify(div)) .. ')')
    end
    -- ::: references -- definition list "R1 / : entry", linked from [@R1].
    if div.classes:includes('references') then
      local out = pandoc.Blocks{ RawB('#zrefs[') }
      for _, b in ipairs(div.content) do
        if b.t == 'DefinitionList' then
          for _, item in ipairs(b.content) do
            out:insert(RawB('#zref(' .. q(pandoc.utils.stringify(item[1])) .. ')['))
            out:extend(item[2][1] or {})
            out:insert(RawB(']'))
          end
        end
      end
      out:insert(RawB(']'))
      return out
    end
  end,
}

-- Order matters: records are read in first, so every later pass styles them too.
return {
  { Pandoc = expand_placeholders },
  special,
  inline_notation,
  urdu_runs,
  { Pandoc = run_in_paragraphs },
  blocks,
}
