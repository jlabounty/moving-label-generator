/* ─────────────────────────────────────────────────────────────
   Box Label Maker — app.js
   Pure vanilla JS. QR codes via qrious (CDN).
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
  'Books', 'Clothes', 'Shoes', 'Kitchen Items', 'Dishes & Glassware',
  'Pots & Pans', 'Pantry Food', 'Toiletries', 'Bedding & Linens', 'Towels',
  'Electronics', 'Cables & Accessories', 'Tools', 'Cleaning Supplies', 'Decor',
  'Photos & Frames', 'Office Supplies', 'Toys', 'Games', 'Sports Equipment',
  'Holiday Decorations', 'Miscellaneous',
];

const TAG_DEFS = [
  { key: 'fragile',     label: 'FRAGILE',      filled: true  },
  { key: 'priority',    label: 'OPEN FIRST',   filled: true  },
  { key: 'heavy',       label: 'HEAVY',        filled: false },
  { key: 'donotstack',  label: 'DO NOT STACK', filled: false },
];

// Fixed clock positions for circle arc tags (canvas angle: 0 = top, π/2 = right)
const TAG_CLOCK_ANGLES = {
  fragile:     0,             // 12 o'clock
  priority:    Math.PI / 2,  // 3 o'clock
  heavy:       Math.PI,      // 6 o'clock
  donotstack: -Math.PI / 2,  // 9 o'clock
};

const FORMATS = {
  '4x6':    { w: 812, h: 1218 },
  'circle': { w: 300, h: 300  },
};

// ── State ──────────────────────────────────────────────────────

const state = {
  format:       '4x6',
  rooms:        STANDARD_ROOMS.map(r => ({ ...r })),
  selectedRoom: 'Kitchen',
  counters:     {},
  contentsList: [],   // array of strings
  qrValue:      '',
  autoQr:       false,
  tags:         new Set(),
};

// ── localStorage ───────────────────────────────────────────────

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

    // contentsList: new key; fall back to legacy string key
    const cl = JSON.parse(localStorage.getItem('mlg_contentsList'));
    if (Array.isArray(cl)) {
      state.contentsList = cl;
    } else {
      const legacy = localStorage.getItem('mlg_lastContents');
      if (legacy && legacy.trim()) state.contentsList = [legacy.trim()];
    }

    const qrValue = localStorage.getItem('mlg_qrValue');
    if (typeof qrValue === 'string') state.qrValue = qrValue;

    state.autoQr = localStorage.getItem('mlg_autoQr') === 'true';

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
    localStorage.setItem('mlg_contentsList', JSON.stringify(state.contentsList));
    localStorage.setItem('mlg_qrValue',      state.qrValue);
    localStorage.setItem('mlg_autoQr',       state.autoQr);
    localStorage.setItem('mlg_format',       state.format);
  } catch (_) { /* ignore */ }
}

// ── Helpers ────────────────────────────────────────────────────

function getRoom()  { return state.rooms.find(r => r.name === state.selectedRoom) || state.rooms[0]; }
function getCount() { return state.counters[state.selectedRoom] || 1; }
function getCode()  { return getRoom().abbrev + getCount(); }

function generateAbbrev(name) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.map(w => w[0]).join('').slice(0, 3).toUpperCase();
}

/** Truncate text to fit maxWidth px, appending ellipsis if needed. */
function truncateText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '\u2026').width > maxWidth) t = t.slice(0, -1);
  return t + '\u2026';
}

/**
 * Returns the effective QR value: explicit URL/text takes priority;
 * if blank and autoQr is on, builds a string from box code + contents.
 */
function getEffectiveQrValue() {
  if (state.qrValue.trim()) return state.qrValue.trim();
  if (state.autoQr) {
    const code     = getCode();
    const contents = state.contentsList.join(', ');
    return contents ? `${code}: ${contents}` : code;
  }
  return '';
}

/** Generate an offscreen canvas with a QR code using QRious. */
function generateQRCanvas(value, size) {
  if (typeof QRious === 'undefined' || !value) return null;
  const el = document.createElement('canvas');
  new QRious({ element: el, value, size, background: '#ffffff', foreground: '#000000', padding: 4 });
  return el;
}

// ── Canvas setup ───────────────────────────────────────────────

const canvas = document.getElementById('label-canvas');
const ctx    = canvas.getContext('2d');

function renderLabel() {
  const fmt = FORMATS[state.format];
  canvas.width  = fmt.w;
  canvas.height = fmt.h;
  ctx.clearRect(0, 0, fmt.w, fmt.h);

  if (state.format === '4x6') render4x6(ctx, fmt.w, fmt.h);
  else                         renderCircle(ctx, fmt.w);
}

// ── 4×6 label ─────────────────────────────────────────────────

function render4x6(ctx, W, H) {
  const room       = getRoom();
  const code       = getCode();
  const activeTags = TAG_DEFS.filter(t => state.tags.has(t.key));
  const hasQR      = !!getEffectiveQrValue();

  const PAD     = 38;
  const QR_SIZE = 180;

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Border
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 7;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // ── QR code (top-right corner) ────────────────────────────
  if (hasQR) {
    const qrCanvas = generateQRCanvas(getEffectiveQrValue(), QR_SIZE);
    if (qrCanvas) ctx.drawImage(qrCanvas, W - PAD - QR_SIZE, PAD);
  }

  // ── Box code (huge, left) ─────────────────────────────────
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

  // ── Room name (right-aligned, below code) ─────────────────
  const roomY = PAD + codeFontSize * 0.88 + 58;
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(room.name.toUpperCase(), W - PAD, roomY);

  // ── Divider 1 (below code+room, or below QR if taller) ────
  let div1Y = roomY + 28;
  if (hasQR) div1Y = Math.max(div1Y, PAD + QR_SIZE + 20);
  drawHRule(ctx, PAD, W - PAD, div1Y, 5);

  // ── Contents (bulleted list) ──────────────────────────────
  const contentsTop = div1Y + 36;

  if (state.contentsList.length > 0) {
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.fillStyle = '#888888';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('CONTENTS', PAD, contentsTop + 28);

    const n = state.contentsList.length;
    const contentFontSize = n >= 6 ? 40 : n >= 4 ? 46 : 52;
    const lineH = Math.floor(contentFontSize * 1.35);

    ctx.font = `${contentFontSize}px Arial, sans-serif`;
    ctx.fillStyle = '#000000';

    const textStartY = contentsTop + 28 + contentFontSize + 10;
    const tagsReserve = activeTags.length > 0 ? 220 : 0;
    const maxItems = Math.max(1, Math.floor((H - tagsReserve - 30 - textStartY) / lineH));

    state.contentsList.slice(0, maxItems).forEach((item, i) => {
      const line = truncateText(ctx, '\u2022 ' + item, W - PAD * 2);
      ctx.fillText(line, PAD, textStartY + i * lineH);
    });
  } else {
    ctx.font = 'italic 48px Arial, sans-serif';
    ctx.fillStyle = '#cccccc';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('Add contents above', PAD, contentsTop + 56);
  }

  // ── Tags ──────────────────────────────────────────────────
  if (activeTags.length > 0) {
    const tagAreaY = H - 215;
    drawHRule(ctx, PAD, W - PAD, tagAreaY, 3);
    drawTags(ctx, activeTags, PAD, tagAreaY + 28, W - PAD * 2);
  }
}

/** Draw inline tag badges, wrapping to next row as needed. */
function drawTags(ctx, activeTags, x0, y0, maxW) {
  const FONT_SIZE = 40;
  const BADGE_H   = 74;
  const PAD_X     = 16;
  const GAP       = 14;
  const ROW_GAP   = 14;

  ctx.font = `bold ${FONT_SIZE}px Arial, sans-serif`;
  let curX = x0, curY = y0;

  for (const tag of activeTags) {
    const tw = ctx.measureText(tag.label).width;
    const bw = tw + PAD_X * 2;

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
  const R    = D / 2;           // canvas centre
  const INSET = Math.floor(D * 0.07); // safe bleed margin — keeps content clear of sticker edge
  const Re   = R - INSET;       // effective drawing radius
  const De   = Re * 2;          // effective diameter (used for font-size scaling)

  const room       = getRoom();
  const code       = getCode();
  const hasContent = state.contentsList.length > 0;
  const hasQR      = !!getEffectiveQrValue();
  const activeTags = TAG_DEFS.filter(t => state.tags.has(t.key));

  ctx.save();

  // Clip inner content to the effective circle
  ctx.beginPath();
  ctx.arc(R, R, Re - 1, 0, Math.PI * 2);
  ctx.clip();

  // Background (fill full canvas so bleed area is white too)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, D, D);

  // ── Inner content ─────────────────────────────────────────
  const codeLen = code.length;
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  if (hasQR) {
    // QR-dominant: large QR + small code label above
    const qrSize       = Math.floor(De * 0.55);
    const codeFontSize = Math.floor(De * 0.09);
    const GAP          = Math.floor(De * 0.03);

    const stackH = Math.floor(codeFontSize * 0.8) + GAP + qrSize;
    let y = R - stackH / 2;

    ctx.font = `bold ${codeFontSize}px Arial, sans-serif`;
    ctx.fillText(code, R, y + codeFontSize * 0.8);
    y += Math.floor(codeFontSize * 0.8) + GAP;

    const qrTopY  = y;
    const qrCanvas = generateQRCanvas(getEffectiveQrValue(), qrSize);
    if (qrCanvas) ctx.drawImage(qrCanvas, R - qrSize / 2, qrTopY);

    // Side content items in the crescent spaces left and right of the QR
    const sideAvailW = Re - qrSize / 2;
    const qrCenterY  = qrTopY + qrSize / 2;

    // Font height must fit within the crescent width (leave a small margin)
    const sideFontSize = Math.max(8, Math.floor(sideAvailW * 0.62));

    // Max text length: constrained by the circle chord at leftX/rightX,
    // offset from the circle centre to qrCenterY (not symmetric).
    const sideDx        = R - (R - qrSize / 2 - sideAvailW / 2);  // = qrSize/2 + sideAvailW/2
    const sideHalfChord = Math.sqrt(Math.max(0, (Re - 3) ** 2 - sideDx * sideDx));
    // qrCenterY may not sit at R — use the tighter of up/down extents, then cap at qrSize
    const halfExtent = Math.min(
      qrCenterY - (R - sideHalfChord),   // distance to top circle boundary
      (R + sideHalfChord) - qrCenterY    // distance to bottom circle boundary
    );
    // Also keep text within the QR vertical span so it won't collide with the code label above
    const maxTextLen = Math.floor(Math.min(halfExtent * 2, qrSize) * 0.84);

    ctx.font = `bold ${sideFontSize}px Arial, sans-serif`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle    = '#000000';

    if (state.contentsList.length > 0) {
      const leftX = R - qrSize / 2 - sideAvailW / 2;
      ctx.save();
      ctx.translate(leftX, qrCenterY);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(truncateText(ctx, state.contentsList[0], maxTextLen), 0, 0);
      ctx.restore();
    }
    if (state.contentsList.length > 1) {
      const rightX = R + qrSize / 2 + sideAvailW / 2;
      ctx.save();
      ctx.translate(rightX, qrCenterY);
      ctx.rotate(Math.PI / 2);
      ctx.fillText(truncateText(ctx, state.contentsList[1], maxTextLen), 0, 0);
      ctx.restore();
    }

  } else {
    // Standard: code + room abbrev + optional first content item
    const codeFontSize = hasContent
      ? (codeLen <= 2 ? Math.floor(De * 0.27) : codeLen <= 3 ? Math.floor(De * 0.22) : Math.floor(De * 0.18))
      : (codeLen <= 2 ? Math.floor(De * 0.38) : codeLen <= 3 ? Math.floor(De * 0.30) : Math.floor(De * 0.24));

    const abbrevFontSize  = Math.floor(De * (hasContent ? 0.085 : 0.11));
    const contentFontSize = Math.floor(De * 0.074);
    const GAP             = Math.floor(De * 0.032);

    let stackH = codeFontSize * 0.8 + GAP + abbrevFontSize;
    if (hasContent) stackH += GAP + contentFontSize;

    let y = R - stackH / 2;

    ctx.font = `900 ${codeFontSize}px Arial, sans-serif`;
    ctx.fillText(code, R, y + codeFontSize * 0.8);
    y += codeFontSize * 0.8 + GAP;

    ctx.font = `bold ${abbrevFontSize}px Arial, sans-serif`;
    ctx.fillText(room.abbrev, R, y + abbrevFontSize * 0.8);
    y += abbrevFontSize + GAP;

    if (hasContent) {
      ctx.font = `${contentFontSize}px Arial, sans-serif`;
      const line = truncateText(ctx, state.contentsList[0], Math.floor(Re * 1.3));
      ctx.fillText(line, R, y + contentFontSize * 0.8);
    }
  }

  ctx.restore();

  // Border — drawn at effective radius, on top of clipped content
  ctx.beginPath();
  ctx.arc(R, R, Re - 4, 0, Math.PI * 2);
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#000000';
  ctx.stroke();

  // Arc tags on top of border ring (unclipped, uses Re/De for positioning)
  if (activeTags.length > 0) drawCircleTags(ctx, R, Re, De, activeTags);
}

// ── Arc text helpers ──────────────────────────────────────────

/**
 * Draw text curved along an arc.
 *
 * Angle convention: 0 = top (12 o'clock), π/2 = right (3 o'clock),
 *   π = bottom (6 o'clock), -π/2 = left (9 o'clock).
 *
 * Characters are drawn with their baseline facing inward and ascenders
 * pointing outward — readable when you rotate the sticker to face that position.
 */
function drawArcText(ctx, text, cx, cy, textRadius, centerAngle) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  const chars = text.split('');
  // Letter spacing proportional to font size (~8% of cap width keeps arc text readable)
  const KERN  = Math.max(1, ctx.measureText('M').width * 0.08);

  const totalWidth = chars.reduce((sum, ch) => sum + ctx.measureText(ch).width + KERN, 0) - KERN;
  const angularSpan = totalWidth / textRadius;

  let angle = centerAngle - angularSpan / 2;

  for (const ch of chars) {
    const charW    = ctx.measureText(ch).width;
    const charAngle = angle + charW / textRadius / 2;

    ctx.save();
    ctx.translate(cx, cy);
    // rotate(θ) + draw at (0, -r) places the character at clock position θ
    ctx.rotate(charAngle);
    // White halo to cover the border behind the text
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';
    ctx.strokeText(ch, 0, -textRadius);
    // Black fill on top
    ctx.fillText(ch, 0, -textRadius);
    ctx.restore();

    angle += (charW + KERN) / textRadius;
  }
}

/**
 * Draw active tags as curved text at fixed clock positions.
 * cx/cy = canvas centre (= original R), Re = effective circle radius, De = sizing diameter.
 */
function drawCircleTags(ctx, cx, Re, De, activeTags) {
  const fontSize  = Math.floor(De * 0.088);
  // textRadius: baseline must sit close enough that ascenders (capHeight outward)
  // stay within the canvas. Cap height ≈ fontSize * 0.72.
  const capHeight  = Math.ceil(fontSize * 0.72);
  const textRadius = Re - capHeight - Math.floor(De * 0.03);

  ctx.font      = `bold ${fontSize}px Arial, sans-serif`;
  ctx.fillStyle = '#000000';

  for (const tag of activeTags) {
    const angle = TAG_CLOCK_ANGLES[tag.key];
    if (angle === undefined) continue;
    drawArcText(ctx, tag.label, cx, cx, textRadius, angle);
  }
}

// ── UI Updates ─────────────────────────────────────────────────

function updateRoomSelect() {
  const sel = document.getElementById('room-select');
  sel.innerHTML = '';
  state.rooms.forEach(r => {
    const opt = document.createElement('option');
    opt.value = r.name;
    opt.textContent = r.name;
    sel.appendChild(opt);
  });
  const addOpt = document.createElement('option');
  addOpt.value = '__add__';
  addOpt.textContent = '+ Add custom room\u2026';
  sel.appendChild(addOpt);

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

/** Rebuild the pill list from state.contentsList. */
function renderContentsList() {
  const container = document.getElementById('contents-pills');
  container.innerHTML = '';
  state.contentsList.forEach((item, i) => {
    const pill = document.createElement('div');
    pill.className = 'content-pill';

    const span = document.createElement('span');
    span.textContent = item;

    const btn = document.createElement('button');
    btn.textContent = '\u00d7';
    btn.className = 'pill-remove';
    btn.setAttribute('aria-label', `Remove ${item}`);
    btn.addEventListener('click', () => onRemoveContent(i));

    pill.appendChild(span);
    pill.appendChild(btn);
    container.appendChild(pill);
  });
}

function syncShareButton() {
  const shareBtn  = document.getElementById('btn-share');
  const shareNote = document.getElementById('share-note');
  const testFile  = new File([''], 'test.png', { type: 'image/png' });
  const supported = navigator.canShare && navigator.canShare({ files: [testFile] });
  shareBtn.classList.toggle('hidden', !supported);
  shareNote.classList.toggle('hidden', !!supported);
}

// ── Event Handlers ─────────────────────────────────────────────

function onRoomChange(e) {
  const val = e.target.value;
  if (val === '__add__') {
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

function onAddContent() {
  const input = document.getElementById('contents-input');
  const val   = input.value.trim();
  if (!val || state.contentsList.includes(val)) { input.value = ''; return; }
  state.contentsList.push(val);
  input.value = '';
  renderContentsList();
  saveState();
  renderLabel();
}

function onRemoveContent(index) {
  state.contentsList.splice(index, 1);
  renderContentsList();
  saveState();
  renderLabel();
}

function onQrChange(e) {
  state.qrValue = e.target.value;
  saveState();
  renderLabel();
}

function onAutoQrChange(e) {
  state.autoQr = e.target.checked;
  saveState();
  renderLabel();
}

function onTagToggle(key) {
  if (state.tags.has(key)) state.tags.delete(key);
  else                      state.tags.add(key);
  updateTagChips();
  saveState();
  renderLabel();
}

function onFormatSwitch(format) {
  state.format = format;
  document.querySelectorAll('.format-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.format === format);
  });
  saveState();
  renderLabel();
}

function onAddRoomConfirm() {
  const nameInput   = document.getElementById('new-room-name');
  const abbrevInput = document.getElementById('new-room-abbrev');
  const name        = nameInput.value.trim();
  const abbrev      = (abbrevInput.value.trim() || generateAbbrev(name)).toUpperCase().slice(0, 4);

  if (!name) { nameInput.focus(); return; }
  if (state.rooms.find(r => r.name.toLowerCase() === name.toLowerCase())) {
    nameInput.select(); return;
  }

  state.rooms.push({ name, abbrev });
  state.selectedRoom = name;
  updateRoomSelect();
  updateCodeDisplay();
  saveState();
  renderLabel();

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
    a.href = url;
    a.download = buildFilename();
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }, 'image/png');
}

async function onShare() {
  canvas.toBlob(async blob => {
    const file = new File([blob], buildFilename(), { type: 'image/png' });
    try {
      await navigator.share({ files: [file], title: `Box Label ${getCode()}` });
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

  populateTagsGrid();
  populateContentsDatalist();
  updateRoomSelect();
  updateCodeDisplay();
  updateTagChips();
  renderContentsList();

  document.getElementById('contents-input').value = '';
  document.getElementById('qr-input').value = state.qrValue;

  document.querySelectorAll('.format-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.format === state.format);
    btn.addEventListener('click', () => onFormatSwitch(btn.dataset.format));
  });

  syncShareButton();

  // Event wiring
  document.getElementById('room-select').addEventListener('change', onRoomChange);
  document.getElementById('btn-increment').addEventListener('click', onIncrement);
  document.getElementById('btn-decrement').addEventListener('click', onDecrement);

  document.getElementById('btn-add-content').addEventListener('click', onAddContent);
  document.getElementById('contents-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); onAddContent(); }
  });

  document.getElementById('qr-input').addEventListener('input', onQrChange);
  const autoQrCb = document.getElementById('auto-qr-checkbox');
  autoQrCb.checked = state.autoQr;
  autoQrCb.addEventListener('change', onAutoQrChange);

  document.getElementById('btn-download').addEventListener('click', onDownload);
  document.getElementById('btn-share').addEventListener('click', onShare);

  document.getElementById('add-room-confirm').addEventListener('click', onAddRoomConfirm);
  document.getElementById('add-room-cancel').addEventListener('click', onAddRoomCancel);
  document.getElementById('new-room-name').addEventListener('keydown', e => {
    if (e.key === 'Enter') onAddRoomConfirm();
  });
  document.getElementById('new-room-abbrev').addEventListener('keydown', e => {
    if (e.key === 'Enter') onAddRoomConfirm();
  });
  document.getElementById('new-room-name').addEventListener('input', function () {
    const a = document.getElementById('new-room-abbrev');
    if (!a._manuallyEdited) a.value = generateAbbrev(this.value);
  });
  document.getElementById('new-room-abbrev').addEventListener('input', function () {
    this._manuallyEdited = !!this.value;
  });

  renderLabel();
}

document.addEventListener('DOMContentLoaded', init);
