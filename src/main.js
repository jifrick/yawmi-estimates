import { jsPDF } from 'jspdf';
import { calculate, CURRENCIES, money } from './calc.mjs';
import './style.css';

const $ = id => document.getElementById(id);
const form = $('estimate-form');
const itemsEl = $('items');
const STORAGE_KEY = 'yawmi-estimate-v1';
const fields = ['business', 'businessEmail', 'businessPhone', 'client', 'clientEmail', 'project', 'number', 'date', 'validUntil', 'currency', 'discount', 'tax', 'notes', 'terms'];
let items = [{ id: crypto.randomUUID(), description: '', quantity: '1', rate: '0' }];

function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dateLabel(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return '-';
  const d = new Date(`${value}T12:00:00`);
  return Number.isNaN(d.valueOf()) ? '-' : new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
}
function readFields() {
  return Object.fromEntries(fields.map(key => [key, String(form.elements.namedItem(key)?.value ?? '').trim()]));
}
function escapeName(str) {
  return (str || '').trim() || 'Your next great project.';
}
function collect() {
  const data = readFields();
  const currentItems = [...itemsEl.querySelectorAll('.item-card')].map(card => ({
    id: card.dataset.id,
    description: card.querySelector('[data-field="description"]').value.trim(),
    quantity: card.querySelector('[data-field="quantity"]').value,
    rate: card.querySelector('[data-field="rate"]').value
  }));
  items = currentItems;
  return { data, items: currentItems };
}
function renderItems() {
  itemsEl.replaceChildren();
  items.forEach((item, index) => {
    const card = document.createElement('div');
    card.className = 'item-card';
    card.dataset.id = item.id;
    // Only static markup is inserted; user values are assigned through input.value below.
    card.innerHTML = `<div class="item-top"><strong>Item ${index + 1}</strong><button type="button" class="remove-item" aria-label="Remove item ${index + 1}" ${items.length === 1 ? 'disabled' : ''}>Remove</button></div><div class="item-grid"><div class="item-field"><label for="item-desc-${index}">Service or deliverable *</label><input class="item-input" id="item-desc-${index}" data-field="description" maxlength="140" required placeholder="e.g. Discovery workshop"></div><div class="item-field"><label for="item-qty-${index}">Qty *</label><input class="item-input" id="item-qty-${index}" data-field="quantity" type="number" min="0.01" max="100000" step="any" required inputmode="decimal"></div><div class="item-field"><label for="item-rate-${index}">Rate *</label><input class="item-input" id="item-rate-${index}" data-field="rate" type="number" min="0" max="100000000" step="0.01" required inputmode="decimal"></div></div>`;
    card.querySelector('[data-field="description"]').value = item.description;
    card.querySelector('[data-field="quantity"]').value = item.quantity;
    card.querySelector('[data-field="rate"]').value = item.rate;
    card.querySelector('.remove-item').addEventListener('click', () => {
      items = collect().items.filter(x => x.id !== item.id);
      renderItems(); update();
    });
    itemsEl.append(card);
  });
}
function put(id, value) { $(id).textContent = value; }
function renderPreview({ data, items: quoteItems }) {
  const currency = CURRENCIES.includes(data.currency) ? data.currency : 'INR';
  put('preview-title', escapeName(data.project));
  put('p-business', data.business || 'Your business');
  put('p-business-details', [data.businessEmail, data.businessPhone].filter(Boolean).join('\n'));
  put('p-client', data.client || 'Your client');
  put('p-client-email', data.clientEmail);
  put('p-number', data.number || 'EST-001');
  put('p-date', dateLabel(data.date));
  put('p-valid', dateLabel(data.validUntil));
  const body = $('p-items'); body.replaceChildren();
  let totals;
  try { totals = calculate(quoteItems.map(x => ({ ...x, quantity: x.quantity || '1', rate: x.rate || '0' })), data.discount || 0, data.tax || 0); }
  catch { totals = { lines: [], subtotalCents: 0, discountCents: 0, taxCents: 0, totalCents: 0 }; }
  quoteItems.forEach((item, index) => {
    const tr = document.createElement('tr');
    const cells = [item.description || `Service ${index + 1}`, item.quantity || '-', money(totals.lines[index]?.rateCents ?? 0, currency), money(totals.lines[index]?.amountCents ?? 0, currency)];
    cells.forEach(value => { const td = document.createElement('td'); td.textContent = value; tr.append(td); });
    body.append(tr);
  });
  put('p-subtotal', money(totals.subtotalCents, currency));
  put('p-discount-label', `Discount (${data.discount || 0}%)`);
  put('p-discount', `-${money(totals.discountCents, currency)}`);
  put('p-tax-label', `Tax (${data.tax || 0}%)`);
  put('p-tax', money(totals.taxCents, currency));
  put('p-total', money(totals.totalCents, currency));
  $('p-discount-row').hidden = !(Number(data.discount) > 0);
  $('p-tax-row').hidden = !(Number(data.tax) > 0);
  put('p-notes', data.notes); $('p-notes-section').hidden = !data.notes;
  put('p-terms', data.terms); $('p-terms-section').hidden = !data.terms;
}
function saveDraft(quote) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(quote)); }
  catch { $('form-status').textContent = 'Your browser could not save this draft. You can still download it.'; }
}
function update() {
  const quote = collect(); renderPreview(quote); saveDraft(quote);
  if ($('form-status').textContent && !/could not save/.test($('form-status').textContent)) $('form-status').textContent = '';
}
function restore() {
  $('date').value = todayLocal();
  try {
    const draft = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (draft && typeof draft === 'object' && draft.data && Array.isArray(draft.items)) {
      fields.forEach(key => { const el = form.elements.namedItem(key); if (el && typeof draft.data[key] === 'string') el.value = draft.data[key]; });
      items = draft.items.slice(0, 40).filter(x => x && typeof x === 'object').map(x => ({ id: crypto.randomUUID(), description: String(x.description || '').slice(0, 140), quantity: String(x.quantity ?? 1), rate: String(x.rate ?? 0) }));
      if (!items.length) items = [{ id: crypto.randomUUID(), description: '', quantity: '1', rate: '0' }];
    }
  } catch { /* A corrupt draft starts fresh. */ }
  if (!CURRENCIES.includes($('currency').value)) $('currency').value = 'INR';
  renderItems(); update();
}
function validate() {
  const quote = collect();
  $('form-status').textContent = '';
  for (const el of form.querySelectorAll('input,select,textarea')) el.removeAttribute('aria-invalid');
  for (const el of [...form.querySelectorAll('input[required]'), ...itemsEl.querySelectorAll('input[required]')]) {
    if (!el.checkValidity()) { el.setAttribute('aria-invalid', 'true'); $('form-status').textContent = 'Please complete the highlighted field before downloading.'; el.focus(); return null; }
  }
  for (const el of form.querySelectorAll('input[type="email"],input[type="number"]')) {
    if (el.value && !el.checkValidity()) { el.setAttribute('aria-invalid', 'true'); $('form-status').textContent = 'Please check the email, discount, or tax value.'; el.focus(); return null; }
  }
  if (quote.data.validUntil && quote.data.validUntil < quote.data.date) { $('valid-until').setAttribute('aria-invalid', 'true'); $('form-status').textContent = 'The valid-until date must be on or after the issue date.'; $('valid-until').focus(); return null; }
  try { return { ...quote, totals: calculate(quote.items, quote.data.discount || 0, quote.data.tax || 0) }; }
  catch (error) { $('form-status').textContent = error.message; return null; }
}
function pdfText(value) {
  return String(value || '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/[^\x20-\x7E\n]/g, '?');
}
function downloadPdf(quote) {
  const { data, totals } = quote;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const W = 210, M = 20, R = W - M, bottom = 277;
  const ink = [28, 28, 29], muted = [105, 101, 98], orange = [255, 90, 31];
  const fmt = cents => `${data.currency} ${(cents / 100).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  let y = 21;
  const set = (size = 10, color = ink, bold = false) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...color); };
  const line = yy => { doc.setDrawColor(224, 220, 216); doc.line(M, yy, R, yy); };
  function newPage() { doc.addPage(); y = 23; set(8, orange, true); doc.text('YAWMI  /  ESTIMATE CONTINUED', M, y); y += 13; }
  function ensure(height) { if (y + height > bottom) newPage(); }
  function block(label, value, x, width) {
    set(7, muted, true); doc.text(label, x, y);
    set(10, ink, true); const text = doc.splitTextToSize(pdfText(value || '-'), width); doc.text(text, x, y + 8);
    return Math.max(15, 8 + text.length * 4.5);
  }
  set(9, orange, true); doc.text('ESTIMATE', M, y); set(18, ink, true); doc.text('yawmi.', R, y + 1, { align: 'right' }); y += 22;
  set(22, ink, true); const title = doc.splitTextToSize(pdfText(data.project), 165); doc.text(title, M, y); y += title.length * 9 + 10;
  const startY = y; const h1 = block('FROM', data.business, M, 78); y = startY; const h2 = block('PREPARED FOR', data.client, 111, 78); y = startY + Math.max(h1, h2) + 2;
  if (data.businessEmail || data.businessPhone) { set(8, muted); doc.text(doc.splitTextToSize(pdfText([data.businessEmail, data.businessPhone].filter(Boolean).join('  |  ')), 168), M, y); y += 8; }
  if (data.clientEmail) { set(8, muted); doc.text(pdfText(data.clientEmail), M, y); y += 9; }
  line(y); y += 8;
  const meta = [['ESTIMATE NO.', data.number || 'EST-001'], ['ISSUED', dateLabel(data.date)], ['VALID UNTIL', dateLabel(data.validUntil)]];
  meta.forEach(([label, value], i) => { const x = M + i * 57; set(7, muted, true); doc.text(label, x, y); set(9, ink, true); doc.text(pdfText(value), x, y + 6); }); y += 19; line(y); y += 12;
  function tableHeader() { set(7, muted, true); doc.text('SERVICE', M, y); doc.text('QTY', 119, y, { align: 'right' }); doc.text('RATE', 151, y, { align: 'right' }); doc.text('AMOUNT', R, y, { align: 'right' }); y += 5; line(y); y += 7; }
  tableHeader();
  totals.lines.forEach(item => {
    const desc = doc.splitTextToSize(pdfText(item.description), 90);
    const height = Math.max(12, desc.length * 4.5 + 5);
    if (y + height > bottom) { newPage(); tableHeader(); }
    set(9, ink, true); doc.text(desc, M, y);
    set(8, ink); doc.text(String(item.quantity), 119, y, { align: 'right' }); doc.text(fmt(item.rateCents), 151, y, { align: 'right' }); doc.text(fmt(item.amountCents), R, y, { align: 'right' });
    y += height; line(y); y += 7;
  });
  ensure(42); const xLabel = 111;
  function totalRow(label, value, bold = false) { set(bold ? 11 : 9, ink, bold); doc.text(label, xLabel, y); doc.text(value, R, y, { align: 'right' }); y += bold ? 11 : 8; }
  totalRow('Subtotal', fmt(totals.subtotalCents));
  if (Number(data.discount) > 0) totalRow(`Discount (${data.discount}%)`, `-${fmt(totals.discountCents)}`);
  if (Number(data.tax) > 0) totalRow(`Tax (${data.tax}%)`, fmt(totals.taxCents));
  line(y); y += 9; totalRow('Estimated total', fmt(totals.totalCents), true); y += 6;
  for (const [label, value] of [['PROJECT NOTES', data.notes], ['PAYMENT TERMS', data.terms]]) {
    if (!value) continue;
    const lines = doc.splitTextToSize(pdfText(value), 166);
    ensure(lines.length * 4.7 + 16);
    set(7, orange, true); doc.text(label, M, y); y += 8;
    set(9, ink); for (const row of lines) { ensure(5); doc.text(row, M, y); y += 4.7; } y += 9;
  }
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) { doc.setPage(p); line(285); set(7, muted); doc.text('Thank you for considering this project.', M, 291); doc.text(`Made with Yawmi by Yawmatic  |  ${p}/${pages}`, R, 291, { align: 'right' }); }
  const filename = `${(data.project || 'estimate').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 45) || 'estimate'}-estimate.pdf`;
  doc.save(filename);
}

form.addEventListener('input', update);
form.addEventListener('change', update);
form.addEventListener('submit', event => event.preventDefault());
itemsEl.addEventListener('input', update);
$('add-item').addEventListener('click', () => {
  items = collect().items;
  if (items.length >= 40) { $('form-status').textContent = 'An estimate can have up to 40 items.'; return; }
  items.push({ id: crypto.randomUUID(), description: '', quantity: '1', rate: '0' }); renderItems(); update();
  itemsEl.lastElementChild.querySelector('input').focus();
});
$('download-pdf').addEventListener('click', () => { const quote = validate(); if (quote) downloadPdf(quote); });
$('print-estimate').addEventListener('click', () => { const quote = validate(); if (quote) window.print(); });
$('clear-draft').addEventListener('click', () => {
  if (!window.confirm('Start a new estimate? This will replace the draft saved on this device.')) return;
  localStorage.removeItem(STORAGE_KEY); form.reset(); $('date').value = todayLocal();
  items = [{ id: crypto.randomUUID(), description: '', quantity: '1', rate: '0' }]; renderItems(); update(); $('business').focus();
});
$('year').textContent = new Date().getFullYear();
restore();

