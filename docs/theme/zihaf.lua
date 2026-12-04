--[[
zihaf.lua -- maps plain Markdown onto the zihaf-doc LaTeX theme.

Authors write ordinary Markdown; this filter adds the house style:

  Markdown                                   LaTeX (theme/zihaf-doc.sty)
  ----------------------------------------   ----------------------------------
  FR-TAQ-01, ADR-024, R-CRW-010 (plain)      \id{…}
  Urdu text (plain)                          \urn{…} Naskh; "·" becomes \syl
  [نقش فریادی]{.ur}                          \ur{…} Nastaliq (verse)
  `=-==`{.wt}                                \wt{…} weight string
  `code`                                     \code{…}
  [Must]{.badge}, [Accepted]{.badge}, …      \must, \accepted, …
  [@R10]                                     \refcite{R10}
  **Lifecycle.** text (top-level paragraph)  \paragraph{Lifecycle} text
  Term / : definition (definition list)      terms environment
  ::: {.keybox|.notebox|.warnbox title=…}    the matching box
  ::: {.steps title=…} + numbered list       steps box
  pipe table                                 tabularx in the theme's table style;
                                             widths from the dash counts
  ::: {#adr-index}                           summary table + every adr/*.md record

Content stays in the AST wherever possible (only the LaTeX around it is raw), so
Quarto still resolves @sec-… cross-references inside boxes, lists and tables.
Only the LaTeX output is styled; other formats get the Markdown unchanged.
]]

if not FORMAT:match('latex') then return {} end

local RawI = function(s) return pandoc.RawInline('latex', s) end
local RawB = function(s) return pandoc.RawBlock('latex', s) end

local ESC = { ['\\'] = '\\textbackslash{}', ['{'] = '\\{', ['}'] = '\\}', ['$'] = '\\$',
  ['&'] = '\\&', ['#'] = '\\#', ['^'] = '\\^{}', ['_'] = '\\_', ['%'] = '\\%',
  ['~'] = '\\textasciitilde{}' }
local function esc(s) return (s:gsub('[\\{}$&#^_%%~]', ESC)) end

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

-- Split a string into leading non-Urdu, the Urdu run, trailing non-Urdu.
local function split_urdu(s)
  local first, last
  for p, c in utf8.codes(s) do
    if is_urdu_cp(c) and (c ~= 0x00B7 or first) then
      first = first or p
      last = p + #utf8.char(c) - 1
    end
  end
  return s:sub(1, first - 1), s:sub(first, last), s:sub(last + 1)
end

local function urn(text)
  return RawI('\\urn{' .. text:gsub('·', '\\syl{}') .. '}')
end

local inline_notation = {
  Code = function(el)
    if el.classes:includes('wt') then return RawI('\\wt{' .. esc(el.text) .. '}') end
    if #el.classes == 0 then return RawI('\\code{' .. esc(el.text) .. '}') end
  end,

  Span = function(el)
    if el.classes:includes('badge') then
      local m = BADGE[pandoc.utils.stringify(el):lower()]
      if m then return RawI('\\' .. m .. '{}') end
    elseif el.classes:includes('ur') then
      return RawI('\\ur{' .. pandoc.utils.stringify(el) .. '}')
    elseif el.classes:includes('urn') then
      return urn(pandoc.utils.stringify(el))
    end
  end,

  Cite = function(el)
    local out = {}
    for _, c in ipairs(el.citations) do
      if not c.id:match('^R%d+$') then return nil end
      out[#out + 1] = '\\refcite{' .. c.id .. '}'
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
    out:insert(RawI('\\id{' .. body .. '}'))
    if post ~= '' then out:insert(pandoc.Str(post)) end
    return out
  end,
}

-- Group runs of Urdu words (Str Space Str …) into one \urn so the phrase keeps
-- right-to-left word order.
local urdu_runs = {
  Inlines = function(inls)
    local out, i = pandoc.Inlines{}, 1
    while i <= #inls do
      local el = inls[i]
      if el.t == 'Str' and has_urdu(el.text) then
        local pre, run, post = split_urdu(el.text)
        local j = i
        while post == '' and inls[j + 1] and inls[j + 1].t == 'Space'
            and inls[j + 2] and inls[j + 2].t == 'Str' and has_urdu(inls[j + 2].text) do
          local p2, r2, s2 = split_urdu(inls[j + 2].text)
          if p2 ~= '' then break end
          run, post, j = run .. ' ' .. r2, s2, j + 2
        end
        if pre ~= '' then out:insert(pandoc.Str(pre)) end
        out:insert(urn(run))
        if post ~= '' then out:insert(pandoc.Str(post)) end
        i = j + 1
      else
        out:insert(el)
        i = i + 1
      end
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

-- Inlines of a cell or definition: its blocks flattened, paragraphs joined by
-- a LaTeX paragraph break.
local function flatten(blocks)
  local out = pandoc.Inlines{}
  for k, b in ipairs(blocks) do
    if k > 1 then out:insert(RawI('\\par ')) end
    if b.content and b.t ~= 'BulletList' and b.t ~= 'OrderedList' then
      out:extend(b.content)
    else
      out:insert(RawI(pandoc.write(pandoc.Pandoc{b}, 'latex')))
    end
  end
  return out
end

-- Pipe table -> tabularx. Column widths come from the dash counts of the
-- separator line: every column but the widest gets a fixed width (in mm, from
-- its share of the text width); the widest stretches (Y).
local TEXTWIDTH_MM = 156
local function table_to_tabularx(tbl)
  local specs = tbl.colspecs
  local n = #specs
  local widths, widest = {}, 1
  for k, cs in ipairs(specs) do
    widths[k] = (type(cs[2]) == 'number' and cs[2]) or (1 / n)
    if widths[k] > widths[widest] then widest = k end
  end
  local cols = {}
  for k, cs in ipairs(specs) do
    if k == widest then
      cols[k] = 'Y'
    else
      local letter = ({ AlignRight = 'R', AlignCenter = 'C' })[cs[1]] or 'L'
      cols[k] = string.format('%s{%dmm}', letter, math.floor(widths[k] * TEXTWIDTH_MM + 0.5))
    end
  end
  local env = 'tabularx'
  local body_rows = {}
  for _, body in ipairs(tbl.bodies) do
    for _, r in ipairs(body.body) do body_rows[#body_rows + 1] = r end
  end
  if #body_rows > 14 then env = 'xltabular' end

  local out = pandoc.Inlines{ RawI(string.format('\\begin{%s}{\\linewidth}{@{}%s@{}}\n\\toprule\\thead\n',
    env, table.concat(cols))) }
  local function row(cells, header)
    for k, cell in ipairs(cells) do
      if k > 1 then out:insert(RawI(' & ')) end
      if header then out:insert(RawI('\\hd{')) end
      out:extend(flatten(cell.contents))
      if header then out:insert(RawI('}')) end
    end
    out:insert(RawI('\\\\\n'))
  end
  for _, r in ipairs(tbl.head.rows) do row(r.cells, true) end
  out:insert(RawI(env == 'xltabular' and '\\midrule\\endhead\n' or '\\midrule\n'))
  for _, r in ipairs(body_rows) do row(r.cells, false) end
  out:insert(RawI(string.format('\\bottomrule\n\\end{%s}', env)))
  return pandoc.Plain(out)
end

local function attr_title(div)
  local t = div.attributes.title
  return t and esc(t) or nil
end

local BOX = { keybox = true, notebox = true, warnbox = true }

local blocks = {
  OrderedList = function(el)
    -- Let the theme's enumitem labels apply instead of Pandoc's "1." labels.
    el.listAttributes = pandoc.ListAttributes(el.listAttributes.start, 'DefaultStyle', 'DefaultDelim')
    return el
  end,

  DefinitionList = function(el)
    local out = pandoc.Blocks{ RawB('\\begin{terms}') }
    for _, item in ipairs(el.content) do
      local term, defs = item[1], item[2]
      local first = defs[1] or {}
      local inl = pandoc.Inlines{ RawI('\\item[') }
      inl:extend(term)
      inl:insert(RawI('] '))
      inl:extend(flatten(first))
      out:insert(pandoc.Plain(inl))
    end
    out:insert(RawB('\\end{terms}'))
    return out
  end,

  Table = table_to_tabularx,

  Div = function(div)
    local c = div.classes
    for name in pairs(BOX) do
      if c:includes(name) then
        local t = attr_title(div)
        local out = pandoc.Blocks{ RawB('\\begin{' .. name .. '}' .. (t and ('[' .. t .. ']') or '')) }
        out:extend(div.content)
        out:insert(RawB('\\end{' .. name .. '}'))
        return out
      end
    end
    if c:includes('steps') then
      local out = pandoc.Blocks{ RawB('\\begin{stepsbox}{' .. (attr_title(div) or '') .. '}') }
      out:extend(div.content)
      out:insert(RawB('\\end{stepsbox}'))
      return out
    end
  end,
}

-- ---------------------------------------------------------------- run-in paragraphs

-- Only top-level paragraphs become \paragraph; bold leads inside lists stay bold.
local function run_in_paragraphs(doc)
  for k, b in ipairs(doc.blocks) do
    if b.t == 'Para' then
      local label = lead_label(b)
      if label then
        local inl = pandoc.Inlines{ RawI('\\paragraph{' .. esc(label) .. '}') }
        inl:extend(drop_lead(b))
        doc.blocks[k] = pandoc.Para(inl)
      end
    end
  end
  return doc
end

-- ---------------------------------------------------------------- ADRs

local STATUS = { accepted = '\\accepted', proposed = '\\proposed', superseded = '\\superseded' }

local function project_dir()
  return (quarto and quarto.project and quarto.project.directory) or '.'
end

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
  local idx = pandoc.Inlines{ RawI('\\begin{tabularx}{\\linewidth}{@{}L{18mm}Y L{24mm}@{}}\n\\toprule\\thead\n'
    .. '\\hd{ADR} & \\hd{Title} & \\hd{Status}\\\\\n\\midrule\n') }
  for _, a in ipairs(adrs) do
    idx:insert(RawI(string.format('\\hyperref[%s]{%s} & %s & %s\\\\\n',
      a.id:lower(), a.id, esc(a.title), STATUS[a.status])))
  end
  idx:insert(RawI('\\bottomrule\n\\end{tabularx}'))
  local out = pandoc.Blocks{ pandoc.Plain(idx) }

  for _, a in ipairs(adrs) do
    out:insert(RawB(string.format('\\begin{adr}{%s}{%s}{%s}\\phantomsection\\label{%s}',
      a.id, esc(a.title), STATUS[a.status], a.id:lower())))
    for _, b in ipairs(a.blocks) do
      local label = lead_label(b)
      if label then
        local inl = pandoc.Inlines{ RawI('\\adrpart{' .. esc(label) .. '}') }
        inl:extend(drop_lead(b))
        out:insert(pandoc.Para(inl))
      else
        out:insert(b)
      end
    end
    out:insert(RawB('\\end{adr}'))
  end
  return out
end

local function expand_adr_index(doc)
  local out = pandoc.Blocks{}
  for _, b in ipairs(doc.blocks) do
    if b.t == 'Div' and b.identifier == 'adr-index' then
      out:extend(adr_blocks(read_adrs()))
    else
      out:insert(b)
    end
  end
  doc.blocks = out
  return doc
end

-- Order matters: records are read in first, so every later pass styles them too.
-- Quarto gives every book file a chapter heading. A stub whose chapter is still
-- in LaTeX has none (its .tex brings its own \chapter), so drop the empty one.
local function drop_empty_chapters(el)
  if el.level == 1 and #el.content == 0 then return {} end
end

return {
  { Header = drop_empty_chapters },
  { Pandoc = expand_adr_index },
  inline_notation,
  urdu_runs,
  { Pandoc = run_in_paragraphs },
  blocks,
}
