/* ─────────────────────────────────────────────────────────────
   Box Label Maker — app.js
   Pure vanilla JS, no dependencies.
───────────────────────────────────────────────────────────── */

// ── Constants ─────────────────────────────────────────────────

const STANDARD_ROOMS = [
  { name: 'Kitchen',         abbrev: 'K'  },
  { name: 'Living Room',     abbrev: 'LR' },
  { name: 'Master Bedroom',  abbrev: 'MB' },
  { name: 'Bedroom 2',       abbrev: 'B2' },
  { name: 'Bedroom 3',       abbrev: 'B3' },
  { name: 'Bathroom',        abbrev: 'BA' },
  { name: 'Office',          abbrev: 'OF' },
  { name: 'Garage',          abbrev: 'GR' },
  { name: 'Storage',         abbrev: 'ST' },
  { name: 'Basement',        abbrev: 'BS' },
  { name: 'Attic',           abbrev: 'AT' },
];

const CONTENTS_PRESETS = [
  'Books',
  'Clothes',
  'Shoes',
  'Kitchen Items',
  'Dishes & Glassware',
  'Pots & Pans',
  'Pantry Food',
  'Toiletries',
  'Bedding & Linens',
  'Towels',
  'Electronics',
  'Cables & Accessories',
  'Tools',
  'Cleaning Supplies',
  'Decor',
  'Photos & Frames',
  'Office Supplies',
  'Toys',
  'Games',
  'Sports Equipment',
  'Holiday Decorations',
  'Miscellaneous',
];

const TAG_DEFS = [
  { key: 'fragile',     label: 'FRAGILE',       filled: true  },
  { key: 'priority',   label: 'OPEN FIRST',    filled: true  },
  { key: 'heavy',      label: 'HEAVY',         filled: false },
  { key: 'donotstack', label: 'DO NOT STACK',  filled: false },
];

// Canvas dimensions for each format (used both for rendering and export)
const FORMATS = {
  '4x6':    { w: 812, h: 1218 },
  'circle': { w: 300, h: 300  },
};

// ── State ──────────────────────────────────────────────────────

const state = {
  format:       '4x6',
  rooms:        STANDARD_ROOMS.map(r => ({ ...r })),  // mutable copy
  selectedRoom: 'Kitchen',
  counters:     {},   // { [roomName]: number }
  contents:     '',
  tags:         new Set(),
};

// ── localStorage helpers ───────────────────────────────────────

function loadState() {
  try {
    const rooms = JSON.parse(localStorage.getItem('mlg_rooms'));
    if (Array.isArray(rooms) && rooms.length) state.rooms = rooms;

    const counters = JSON.parse(localStorage.getItem('mlg_counters'));
    if (counters && typeof counters === 'object') state.counters = counters;

    const lastRoom = localStorage.getItem('mlg_lastRoom');
    if (lastRoom && state.rooms.find(r => r.name === lastRoom))
      state.selectedRoom = lastRoom;

    const tags = JSON.parse(localStorage.getItem('mlg_lastTags'));
    if (Array.isArray(tags)) state.tags = new Set(tags);

    const contents = localStorage.getItem('mlg_lastContents');
    if (typeof contents === 'string') state.contents = contents;

    const format = localStorage.getItem('mlg_format');
    if (format === '4x6' || format === 'circle') state.format = format;
  } catch (_) { /* ignore */ }
}

function saveState() {
  try {
    localStorage.setItem('mlg_rooms',        JSON.stringify(state.rooms));
    localStorage.setItem('mlg_counters',     JSON.stringify(state.counters));
    localStorage.setItem('mlg_lastRoom',     state.selectedRoom);
    localStorage.setItem('mlg_lastTags',     JSON.stringify([...state.tags]));
    localStorage.setItem('mlg_lastContents', state.contents);
    localStorage.setItem('mlg_format',       state.format);
  } catch (_) { /* ignore */ }
}

// ── Helpers ────────────────────────────────────────────────────

function getRoom() {
  return state.rooms.find(r => r.name === state.selectedRoom) || state.rooms[0];
}

function getCount() {
  return state.counters[state.selectedRoom] || 1;
}

function getCode() {
  return getRoom().abbrev + getCount();
}

/** Auto-generate a short abbreviation from a room name. */
function generateAbbrev(name) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.map(w => w[0]).join('').slice(0, 3).toUpperCase();
}

/** Wrap text to fit within maxWidth pixels, returning array of lines. */
function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// ── Canvas Rendering ───────────────────────────────────────────

const canvas = document.getElementById('label-canvas');
const ctx    = canvas.getContext('2d');

function renderLabel() {
  const fmt = FORMATS[state.format];
  canvas.width  = fmt.w;
  canvas.height = fmt.h;

  ctx.clearRect(0, 0, fmt.w, fmt.h);

  if (state.format === '4x6') {
    render4x6(ctx, fmt.w, fmt.h);
  } else {
    renderCircle(ctx, fmt.w);
  }
}

// ── 4×6 label ─────────────────────────────────────────────────

function render4x6(ctx, W, H) {
  const room      = getRoom();
  const code      = getCode();
  const contents  = state.contents.trim();
  const activeTags = TAG_DEFS.filter(t => state.tags.has(t.key));

  const PAD = 38;

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Outer border
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 7;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // ── Code (huge, top-left) ──────────────────────────────────
  const codeLen = code.length;
  const codeFontSize =
    codeLen <= 2 ? 230 :
    codeLen <= 3 ? 195 :
    codeLen <= 4 ? 158 : 128;

  ctx.font = `900 ${codeFontSize}px Arial, sans-serif`;
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(code, PAD, PAD + codeFontSize * 0.88);

  // ── Room name (right-aligned, below code baseline) ─────────
  const roomY = PAD + codeFontSize * 0.88 + 58;
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(room.name.toUpperCase(), W - PAD, roomY);

  // ── Divider 1 ──────────────────────────────────────────────
  const div1Y = roomY + 28;
  drawHRule(ctx, PAD, W - PAD, div1Y, 5);

  // ── Contents ──────────────────────────────────────────────
  const contentsTop = div1Y + 36;

  if (contents) {
    // "CONTENTS" label
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.fillStyle = '#888888';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('CONTENTS', PAD, contentsTop + 28);

    // Wrapped text
    ctx.font = '52px Arial, sans-serif';
    ctx.fillStyle = '#000000';
    const lines = wrapText(ctx, contents, W - PAD * 2);
    const lineH = 68;
    const textStartY = contentsTop + 28 + 52 + 10;
    const maxLines = Math.floor((H - 260 - textStartY) / lineH);
    lines.slice(0, maxLines).forEach((line, i) => {
      ctx.fillText(line, PAD, textStartY + i * lineH);
    });
  } else {
    // Placeholder
    ctx.font = 'italic 48px Arial, sans-serif';
    ctx.fillStyle = '#cccccc';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('Contents here', PAD, contentsTop + 56);
  }

  // ── Tags ──────────────────────────────────────────────────
  if (activeTags.length > 0) {
    const tagAreaY = H - 215;
    drawHRule(ctx, PAD, W - PAD, tagAreaY, 3);
    drawTags(ctx, activeTags, PAD, tagAreaY + 28, W - PAD * 2);
  }
}

/** Draw tag badges, wrapping to a new row if needed. */
function drawTags(ctx, activeTags, x0, y0, maxW) {
  const FONT_SIZE = 40;
  const BADGE_H   = 74;
  const PAD_X     = 16;
  const GAP       = 14;
  const ROW_GAP   = 14;

  ctx.font = `bold ${FONT_SIZE}px Arial, sans-serif`;

  let curX = x0;
  let curY = y0;

  for (const tag of activeTags) {
    const tw = ctx.measureText(tag.label).width;
    const bw = tw + PAD_X * 2;

    // Wrap to next row?
    if (curX > x0 && curX + bw > x0 + maxW) {
      curX = x0;
      curY += BADGE_H + ROW_GAP;
    }

    if (tag.filled) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(curX, curY, bw, BADGE_H);
      ctx.fillStyle = '#ffffff';
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 3;
      ctx.strokeRect(curX, curY, bw, BADGE_H);
      ctx.fillStyle = '#000000';
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag.label, curX + PAD_X, curY + BADGE_H / 2);

    curX += bw + GAP;
  }
}

/** Draw a horizontal rule. */
function drawHRule(ctx, x1, x2, y, weight) {
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.lineWidth = weight;
  ctx.strokeStyle = '#000000';
  ctx.stroke();
}

// ── 1″ circle label ───────────────────────────────────────────

function renderCircle(ctx, D) {
  const R = D / 2;
  const room = getRoom();
  const code = getCode();

  ctx.save();

  // Clip to circle
  ctx.beginPath();
  ctx.arc(R, R, R - 1, 0, Math.PI * 2);
  ctx.clip();

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, D, D);

  ctx.restore();

  // Border
  ctx.beginPath();
  ctx.arc(R, R, R - 4, 0, Math.PI * 2);
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#000000';
  ctx.stroke();

  // Code — fit dynamically
  const codeLen = code.length;
  const codeFontSize =
    codeLen <= 2 ? Math.floor(D * 0.38) :
    codeLen <= 3 ? Math.floor(D * 0.30) :
                   Math.floor(D * 0.24);

  // Offset code slightly above center to leave room for abbrev
  const codeY = R - Math.floor(D * 0.07);

  ctx.font = `900 ${codeFontSize}px Arial, sans-serif`;
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, R, codeY);

  // Room abbreviation below code
  const abbrevFontSize = Math.floor(D * 0.11);
  const abbrevY = codeY + codeFontSize * 0.56 + abbrevFontSize;

  ctx.font = `bold ${abbrevFontSize}px Arial, sans-serif`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(room.abbrev, R, abbrevY);
}

// ── UI Updates ─────────────────────────────────────────────────

function updateRoomSelect() {
  const sel = document.getElementById('room-select');
  const current = sel.value;

  sel.innerHTML = '';
  state.rooms.forEach(r => {
    const opt = document.createElement('option');
    opt.value = r.name;
    opt.textContent = r.name;
    sel.appendChild(opt);
  });

  // "Add custom room" sentinel at bottom
  const addOpt = document.createElement('option');
  addOpt.value = '__add__';
  addOpt.textContent = '+ Add custom room\u2026';
  sel.appendChild(addOpt);

  // Restore selection
  if (state.rooms.find(r => r.name === state.selectedRoom)) {
    sel.value = state.selectedRoom;
  } else {
    sel.value = state.rooms[0].name;
    state.selectedRoom = state.rooms[0].name;
  }
}

function updateCodeDisplay() {
  document.getElementById('code-display').textContent = getCode();
  document.getElementById('counter-hint').textContent =
    `Box ${getCount()} in ${state.selectedRoom}`;
  document.getElementById('btn-decrement').disabled = getCount() <= 1;
}

function updateTagChips() {
  document.querySelectorAll('.tag-chip').forEach(chip => {
    chip.classList.toggle('active', state.tags.has(chip.dataset.tag));
  });
}

function populateTagsGrid() {
  const grid = document.getElementById('tags-grid');
  grid.innerHTML = '';
  TAG_DEFS.forEach(tag => {
    const btn = document.createElement('button');
    btn.className = 'tag-chip';
    btn.dataset.tag = tag.key;
    btn.textContent = tag.label;
    btn.addEventListener('click', () => onTagToggle(tag.key));
    grid.appendChild(btn);
  });
}

function populateContentsDatalist() {
  const dl = document.getElementById('contents-datalist');
  dl.innerHTML = '';
  CONTENTS_PRESETS.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p;
    dl.appendChild(opt);
  });
}

function syncShareButton() {
  const shareBtn  = document.getElementById('btn-share');
  const shareNote = document.getElementById('share-note');

  const testFile = new File([''], 'test.png', { type: 'image/png' });
  const supported = navigator.canShare && navigator.canShare({ files: [testFile] });

  if (supported) {
    shareBtn.classList.remove('hidden');
    shareNote.classList.add('hidden');
  } else {
    shareBtn.classList.add('hidden');
    shareNote.classList.remove('hidden');
  }
}

// ── Event Handlers ─────────────────────────────────────────────

function onRoomChange(e) {
  const val = e.target.value;
  if (val === '__add__') {
    // Revert the select visually and show the add-room form
    e.target.value = state.selectedRoom;
    document.getElementById('add-room-row').classList.remove('hidden');
    document.getElementById('new-room-name').focus();
    return;
  }
  state.selectedRoom = val;
  updateCodeDisplay();
  saveState();
  renderLabel();
}

function onIncrement() {
  state.counters[state.selectedRoom] = getCount() + 1;
  updateCodeDisplay();
  saveState();
  renderLabel();
}

function onDecrement() {
  if (getCount() <= 1) return;
  state.counters[state.selectedRoom] = getCount() - 1;
  updateCodeDisplay();
  saveState();
  renderLabel();
}

function onContentsChange(e) {
  state.contents = e.target.value;
  saveState();
  renderLabel();
}

function onTagToggle(key) {
  if (state.tags.has(key)) {
    state.tags.delete(key);
  } else {
    state.tags.add(key);
  }
  updateTagChips();
  saveState();
  renderLabel();
}

function onFormatSwitch(format) {
  state.format = format;
  document.querySelectorAll('.format-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.format === format);
  });
  // Tags only apply to 4x6
  document.getElementById('tags-field-group').style.visibility =
    format === 'circle' ? 'hidden' : 'visible';
  saveState();
  renderLabel();
}

function onAddRoomConfirm() {
  const nameInput   = document.getElementById('new-room-name');
  const abbrevInput = document.getElementById('new-room-abbrev');

  const name   = nameInput.value.trim();
  const abbrev = (abbrevInput.value.trim() || generateAbbrev(name)).toUpperCase().slice(0, 4);

  if (!name) {
    nameInput.focus();
    return;
  }

  // Prevent duplicate room names
  if (state.rooms.find(r => r.name.toLowerCase() === name.toLowerCase())) {
    nameInput.select();
    return;
  }

  state.rooms.push({ name, abbrev });
  state.selectedRoom = name;

  updateRoomSelect();
  updateCodeDisplay();
  saveState();
  renderLabel();

  // Hide form and reset
  document.getElementById('add-room-row').classList.add('hidden');
  nameInput.value = '';
  abbrevInput.value = '';
  abbrevInput._manuallyEdited = false;
}

function onAddRoomCancel() {
  document.getElementById('add-room-row').classList.add('hidden');
  document.getElementById('new-room-name').value = '';
  document.getElementById('new-room-abbrev').value = '';
  document.getElementById('new-room-abbrev')._manuallyEdited = false;
}

function onDownload() {
  canvas.toBlob(blob => {
    const url = URL.createObjectURL(blob);
    const a   = document.createElement('a');
    a.href     = url;
    a.download = buildFilename();
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }, 'image/png');
}

async function onShare() {
  canvas.toBlob(async blob => {
    const file = new File([blob], buildFilename(), { type: 'image/png' });
    try {
      await navigator.share({
        files: [file],
        title: `Box Label ${getCode()}`,
      });
    } catch (err) {
      if (err.name !== 'AbortError') console.error('Share failed:', err);
    }
  }, 'image/png');
}

function buildFilename() {
  const code = getCode();
  const room = getRoom().name.replace(/\s+/g, '-');
  return state.format === 'circle'
    ? `label-circle-${code}.png`
    : `label-${code}-${room}.png`;
}

// ── Initialization ─────────────────────────────────────────────

function init() {
  loadState();

  // Populate static UI
  populateTagsGrid();
  populateContentsDatalist();

  // Room select
  updateRoomSelect();
  document.getElementById('room-select').value = state.selectedRoom;

  // Code display
  updateCodeDisplay();

  // Contents input
  document.getElementById('contents-input').value = state.contents;

  // Tag chips
  updateTagChips();

  // Format buttons
  document.querySelectorAll('.format-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.format === state.format);
    btn.addEventListener('click', () => onFormatSwitch(btn.dataset.format));
  });
  // Sync tags visibility for initial format
  document.getElementById('tags-field-group').style.visibility =
    state.format === 'circle' ? 'hidden' : 'visible';

  // Share button availability
  syncShareButton();

  // Event wiring
  document.getElementById('room-select')
    .addEventListener('change', onRoomChange);

  document.getElementById('btn-increment')
    .addEventListener('click', onIncrement);
  document.getElementById('btn-decrement')
    .addEventListener('click', onDecrement);

  document.getElementById('contents-input')
    .addEventListener('input', onContentsChange);

  document.getElementById('btn-download')
    .addEventListener('click', onDownload);
  document.getElementById('btn-share')
    .addEventListener('click', onShare);

  document.getElementById('add-room-confirm')
    .addEventListener('click', onAddRoomConfirm);
  document.getElementById('add-room-cancel')
    .addEventListener('click', onAddRoomCancel);

  // Enter key in add-room name input triggers confirm
  document.getElementById('new-room-name')
    .addEventListener('keydown', e => { if (e.key === 'Enter') onAddRoomConfirm(); });
  document.getElementById('new-room-abbrev')
    .addEventListener('keydown', e => { if (e.key === 'Enter') onAddRoomConfirm(); });

  // Auto-generate abbreviation as user types the room name
  document.getElementById('new-room-name').addEventListener('input', function () {
    const abbrevInput = document.getElementById('new-room-abbrev');
    if (!abbrevInput._manuallyEdited) {
      abbrevInput.value = generateAbbrev(this.value);
    }
  });
  document.getElementById('new-room-abbrev').addEventListener('input', function () {
    this._manuallyEdited = !!this.value;
  });

  // Initial render
  renderLabel();
}

document.addEventListener('DOMContentLoaded', init);
