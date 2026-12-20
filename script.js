const BACKEND_DOMAIN = 'https://xyurabckend.vercel.app';
const API_URL = BACKEND_DOMAIN + '/api/all';
const API_KEY = 'YussXySecret2024';
const POLL_INTERVAL = 15000;

const SUPABASE_URL = 'https://jpzeirjjuewlvbqjlkty.supabase.co';
const SUPABASE_KEY = 'sb_publishable_jPYXfcEodW3wLV2Gp8-9bA_-v9kzf1V';
const PANEL_TABLE = 'pesanan_panel';
const PANEL_LINK = 'https://panel.yussxy.com';
const APPBUG_TABLE = 'app_orders';

let panelOrders = [];
let panelCurrentFilter = 'all';
let appBugOrders = [];
let appBugCurrentFilter = 'all';

const STORAGE = {
  sound: 'om_sound',
  theme: 'om_theme',
    compareRange: 'om_compare_range'
};

let allOrders = [];
let filteredOrders = [];
let currentFilter = 'all';
let currentPage = 1;
const itemsPerPage = 12;
let currentOrderId = null;
let currentOrderData = null;
let pollTimer = null;
let newOrdersCount = 0;
let previousOrderIds = new Set();
let selectedOrderIds = new Set();
let isFirstLoad = true;
let audioCtx = null;
let currentCompareRange = 'today';



const CLICK_SOUND_URL = 'https://assets.mixkit.co/active_storage/sfx/275/275-preview.mp3';
const clickAudio = new Audio(CLICK_SOUND_URL);
clickAudio.volume = 0.25;
clickAudio.preload = 'auto';

function playClick() {
  if (localStorage.getItem(STORAGE.sound) === 'false') return;
  try {
    clickAudio.currentTime = 0;
    clickAudio.play().catch(function() {});
  } catch (e) {}
}

let activeOrderSection = 'produk';

function escapeHtml(text) {
  if (text === null || text === undefined || text === '') return '-';
  const div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatDateTime(dateStr) {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return '-';
    return date.toLocaleDateString('id-ID', {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  } catch (e) { return '-'; }
}

function formatRupiah(amount) {
  if (amount === null || amount === undefined || amount === '') return 'Rp 0';
  const num = Number(amount);
  if (isNaN(num)) return 'Rp 0';
  if (num >= 1000000) return 'Rp ' + (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return 'Rp ' + (num / 1000).toFixed(0) + 'K';
  return 'Rp ' + num.toLocaleString('id-ID');
}

function formatRupiahFull(amount) {
  if (amount === null || amount === undefined || amount === '') return 'Rp 0';
  const num = Number(amount);
  if (isNaN(num)) return 'Rp 0';
  return 'Rp ' + num.toLocaleString('id-ID');
}

function getStatusKey(status) {
  const s = (status || '').toLowerCase();
  if (s === 'completed' || s === 'success' || s === 'sukses') return 'completed';
  if (s === 'processing' || s === 'proses') return 'processing';
  if (s === 'cancelled' || s === 'canceled' || s === 'failed' || s === 'gagal') return 'cancelled';
  if (s === 'refunded' || s === 'refund') return 'refunded';
  return 'pending';
}

function getAppBugStatusKey(status) {
  const s = (status || '').toLowerCase();
  if (s === 'success' || s === 'sukses' || s === 'completed') return 'success';
  if (s === 'processing' || s === 'proses') return 'processing';
  if (s === 'failed' || s === 'gagal' || s === 'cancelled' || s === 'canceled') return 'failed';
  return 'pending';
}

function getAppBugStatusLabel(status) {
  const labels = {
    pending: 'Pending',
    processing: 'Proses',
    success: 'Sukses',
    failed: 'Gagal'
  };
  return labels[getAppBugStatusKey(status)] || 'Pending';
}

function getStatusLabel(status) {
  const labels = {
    pending: 'Pending', processing: 'Proses', completed: 'Selesai',
    cancelled: 'Batal', refunded: 'Refund'
  };
  return labels[getStatusKey(status)] || 'Pending';
}

function getStatusIcon(status) {
  const icons = {
    pending: 'ri-time-line', processing: 'ri-loader-4-line',
    completed: 'ri-checkbox-circle-line', cancelled: 'ri-close-circle-line',
    refunded: 'ri-refund-2-line'
  };
  return icons[getStatusKey(status)] || 'ri-time-line';
}

function showToast(message, type) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.className = 'toast show ' + (type || 'info');
  let icon = 'ri-information-line';
  if (type === 'success') icon = 'ri-checkbox-circle-line';
  if (type === 'error') icon = 'ri-error-warning-line';
  toast.innerHTML = '<i class="' + icon + '"></i><span>' + escapeHtml(message) + '</span>';
  clearTimeout(toast._timer);
  toast._timer = setTimeout(function() { toast.classList.remove('show'); }, 2800);
}

function playSound() {
  if (localStorage.getItem(STORAGE.sound) === 'false') return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.1);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.45);
    osc.start(now);
    osc.stop(now + 0.45);
  } catch (e) {}
}

async function apiCall(action, data) {
  const body = { action: action };
  if (data) body.data = data;
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY },
    body: JSON.stringify(body)
  });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return await response.json();
}

function detectNewOrders(newOrders) {
  if (isFirstLoad) {
    previousOrderIds = new Set(newOrders.map(function(o) { return o.id; }));
    isFirstLoad = false;
    return 0;
  }
  const newIds = [];
  newOrders.forEach(function(o) {
    if (!previousOrderIds.has(o.id)) newIds.push(o.id);
  });
  previousOrderIds = new Set(newOrders.map(function(o) { return o.id; }));
  return newIds.length;
}

function updateNewBadge(count) {
  const badge = document.getElementById('newBadge');
  if (!badge) return;
  if (count > 0) {
    newOrdersCount += count;
    badge.textContent = newOrdersCount > 99 ? '99+' : newOrdersCount;
    badge.style.display = 'flex';
  }
}

function clearNewBadge() {
  newOrdersCount = 0;
  const badge = document.getElementById('newBadge');
  if (badge) badge.style.display = 'none';
}

async function fetchOrders(showToastOnNew) {
  try {
    const result = await apiCall('order_list', { limit: 200 });
    if (result.success && Array.isArray(result.data)) {
      allOrders = result.data.sort(function(a, b) {
        const dateA = new Date(a.created_at || 0).getTime();
        const dateB = new Date(b.created_at || 0).getTime();
        return dateB - dateA;
      });
      const newCount = detectNewOrders(allOrders);
      if (newCount > 0 && !isFirstLoad) {
        updateNewBadge(newCount);
        playSound();
        if (showToastOnNew) showToast(newCount + ' pesanan baru', 'info');
      }
    } else {
      allOrders = [];
    }
    renderAll();
    updateCompare();
  } catch (error) {
    showError();
  }
}

function supabaseHeaders(extra) {
  return Object.assign({
    apikey: SUPABASE_KEY,
    Authorization: 'Bearer ' + SUPABASE_KEY
  }, extra || {});
}

async function fetchPanelOrders(silent) {
  const list = document.getElementById('pesananPanelList');
  if (!list) return;
  if (silent !== true) list.innerHTML = '<div class="panel-empty">Memuat pesanan panel...</div>';
  try {
    const response = await fetch(
      SUPABASE_URL + '/rest/v1/' + PANEL_TABLE + '?select=*&order=created_at.desc',
      { headers: supabaseHeaders() }
    );
    if (!response.ok) throw new Error('HTTP ' + response.status);
    panelOrders = await response.json();
    renderPanelOrders();
  } catch (error) {
    if (silent !== true) {
      list.innerHTML = '<div class="panel-empty">Gagal memuat pesanan panel.</div>';
    }
  }
}

async function updatePanelStatus(orderId, newStatus) {
  try {
    const response = await fetch(
      SUPABASE_URL + '/rest/v1/' + PANEL_TABLE + '?order_id=eq.' + encodeURIComponent(orderId),
      {
        method: 'PATCH',
        headers: supabaseHeaders({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
        body: JSON.stringify({ status: newStatus })
      }
    );
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const rows = await response.json();
    if (!rows.length) throw new Error('Tidak ada data berubah');
    showToast('Status: ' + newStatus, 'success');
    await fetchPanelOrders(true);
  } catch (error) {
    showToast('Gagal update: ' + error.message, 'error');
  }
}

function cleanPhone(value) {
  let phone = String(value || '').replace(/\D/g, '');
  if (phone.startsWith('0')) phone = '62' + phone.slice(1);
  else if (phone.startsWith('8')) phone = '62' + phone;
  return phone;
}

function sendPanelData(order) {
  const phone = cleanPhone(order.whatsapp);
  if (!phone) return showToast('Nomor WhatsApp tidak valid', 'error');
  const date = new Date(order.created_at || Date.now());
  const tanggal = date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
  const jam = date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });
  const ram = String(order.paket_ram || '-').replace(/\s*GB/i, 'GB');
  const message = [
    'Halo kak, berikut pesanan panel kamu di YussXy OrderCenter pada ' + tanggal,
    '',
    'DETAIL PEMBUATAN',
    'Order Id: ' + order.order_id,
    'Waktu: ' + tanggal + ' - ' + jam + ' WIB',
    'Paket: ' + ram + ' Server',
    'Egg: NODEJS',
    'Status: Aktif',
    '',
    'SPESIFIKASI SERVER',
    'Resource: ' + ram + ' RAM',
    'Lokasi: Indonesia',
    'Runtime: Node.js 20',
    '',
    'DATA AKUN PANEL',
    'Username: ' + order.username,
    'Password: ',
    'Login Panel: ' + PANEL_LINK,
    '',
    'PANDUAN SINGKAT',
    '1. Buka link login panel.',
    '2. Masukkan username dan password.',
    '',
    'CATATAN KEAMANAN',
    'Simpan data login dengan baik.',
    'Jangan bagikan password kepada orang lain.'
  ].join('\n');
  window.open('https://wa.me/' + phone + '?text=' + encodeURIComponent(message), '_blank');
}

function panelButtons(order, base) {
  const statusKey = getStatusKey(order.status);
  const button = function(color, attrs, label) {
    return '<button type="button" class="' + base + ' ' + color + '" ' + attrs + '>' + label + '</button>';
  };
  let html = '';
  if (cleanPhone(order.whatsapp)) {
    html += button('wa', 'data-chat title="Chat WhatsApp"', '<i class="ri-whatsapp-line"></i>');
  }
  if (base === 'quick-btn') html += button('ghost', 'data-view title="Detail"', '<i class="ri-eye-line"></i>');
  if (statusKey === 'pending') {
    html += button('warning', 'data-status="processing"', '<i class="ri-loader-4-line"></i>');
  }
  if (statusKey === 'pending' || statusKey === 'processing') {
    html += button('success', 'data-status="success"', '<i class="ri-check-line"></i>') +
      button('danger', 'data-status="failed"', '<i class="ri-close-line"></i>');
  } else {
    html += button(base === 'quick-btn' ? 'blue' : 'primary', 'data-status="processing"', '<i class="ri-refresh-line"></i>');
  }
  if (statusKey !== 'cancelled') {
    html += button(base === 'quick-btn' ? 'blue' : 'primary', 'data-send', '<i class="ri-send-plane-line"></i>');
  }
  return html;
}

function renderPanelOrders() {
  const list = document.getElementById('pesananPanelList');
  if (!list) return;
  const orders = panelCurrentFilter === 'all'
    ? panelOrders
    : panelOrders.filter(function(order) { return order.status === panelCurrentFilter; });
  if (!orders.length) {
    list.innerHTML = '<div class="panel-empty">Tidak ada pesanan panel.</div>';
    return;
  }
  list.innerHTML = orders.map(function(order) {
    const statusKey = getStatusKey(order.status);
    return `
      <div class="order-card ${statusKey}" data-panel-id="${escapeHtml(order.order_id)}">
        <div class="order-header">
          <span class="order-code">${escapeHtml(order.order_id)}</span>
          <span class="order-badge badge-${statusKey}"><i class="${getStatusIcon(order.status)}"></i> ${getStatusLabel(order.status)}</span>
        </div>
        <div class="order-buyer"><i class="ri-user-3-line"></i><span><strong>${escapeHtml(order.akun_pembeli || 'Tidak diketahui')}</strong></span></div>
        <div class="order-meta">
          <div class="order-meta-item"><span class="order-meta-label">Username Panel</span><span class="order-meta-value">${escapeHtml(order.username)}</span></div>
          <div class="order-meta-item"><span class="order-meta-label">Paket RAM</span><span class="order-meta-value">${escapeHtml(order.paket_ram)}</span></div>
          <div class="order-meta-item"><span class="order-meta-label">WhatsApp</span><span class="order-meta-value">${escapeHtml(order.whatsapp)}</span></div>
        </div>
        <div class="order-quick-actions">${panelButtons(order, 'quick-btn')}</div>
      </div>
    `;
  }).join('');
}

function openPanelDetail(order) {
  const modal = document.getElementById('detailModal');
  if (!modal) return;
  const statusKey = getStatusKey(order.status);
  const item = function(label, value, full) {
    return '<div class="detail-item' + (full ? ' full' : '') + '"><span class="detail-item-label">' + label + '</span>' + value + '</div>';
  };
  const text = function(value) {
    return '<span class="detail-item-value">' + escapeHtml(value) + '</span>';
  };
  document.getElementById('modalOrderCode').textContent = order.order_id;
  document.getElementById('modalBody').innerHTML =
    '<div class="detail-section">' +
    '<div class="detail-section-title"><i class="ri-information-line"></i> Info Pesanan</div>' +
    '<div class="detail-grid">' +
    item('Status', '<span class="badge-status status-' + statusKey + '">' + getStatusLabel(order.status) + '</span>', true) +
    item('Order ID', makeCopyable(order.order_id), true) +
    item('Akun Pembeli', makeCopyable(order.akun_pembeli || 'Tidak diketahui'), true) +
    item('Waktu', text(formatDateTime(order.created_at))) +
    item('Harga', text(formatRupiahFull(order.harga))) +
    '</div></div>' +
    '<div class="detail-section">' +
    '<div class="detail-section-title"><i class="ri-server-line"></i> Data Panel</div>' +
    '<div class="detail-grid">' +
    item('Username Panel', makeCopyable(order.username)) +
    item('Paket RAM', text(order.paket_ram)) +
    item('WhatsApp', makeCopyable(order.whatsapp), true) +
    (order.catatan_admin ? item('Catatan', text(order.catatan_admin), true) : '') +
    '</div></div>' +
    '<div class="detail-actions" id="panelDetailActions" data-panel-id="' + escapeHtml(order.order_id) + '">' +
    panelButtons(order, 'action-btn') + '</div>';
  modal.classList.add('show');
  attachCopyListeners();
}



async function fetchAppBugOrders(silent) {
  const list = document.getElementById('pesananAppBugList');
  if (!list) return;
  if (silent !== true) list.innerHTML = '<div class="panel-empty">Memuat pesanan apk bug...</div>';
  try {
    const response = await fetch(
      SUPABASE_URL + '/rest/v1/' + APPBUG_TABLE + '?select=*&order=created_at.desc',
      { headers: supabaseHeaders() }
    );
    if (!response.ok) throw new Error('HTTP ' + response.status);
    appBugOrders = await response.json();
    renderAppBugOrders();
  } catch (error) {
    if (silent !== true) {
      list.innerHTML = '<div class="panel-empty">Gagal memuat pesanan apk bug.</div>';
    }
  }
}

async function updateAppBugStatus(orderId, newStatus) {
  try {
    const response = await fetch(
      SUPABASE_URL + '/rest/v1/' + APPBUG_TABLE + '?order_id=eq.' + encodeURIComponent(orderId),
      {
        method: 'PATCH',
        headers: supabaseHeaders({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
        body: JSON.stringify({ status: newStatus })
      }
    );
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const rows = await response.json();
    if (!rows.length) throw new Error('Tidak ada data berubah');
    showToast('Status: ' + newStatus, 'success');
    closeModal();
    await fetchAppBugOrders(true);
  } catch (error) {
    showToast('Gagal update: ' + error.message, 'error');
  }
}

async function saveAppBugDelivery(orderId) {
  const username = (document.getElementById('appBugDeliveryUser') || {}).value || '';
  const password = (document.getElementById('appBugDeliveryPass') || {}).value || '';
  const telegram = (document.getElementById('appBugDeliveryTg') || {}).value || '';
  try {
    const response = await fetch(
      SUPABASE_URL + '/rest/v1/' + APPBUG_TABLE + '?order_id=eq.' + encodeURIComponent(orderId),
      {
        method: 'PATCH',
        headers: supabaseHeaders({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
        body: JSON.stringify({
          delivery_username: username.trim(),
          delivery_password: password.trim(),
          delivery_telegram: telegram.trim()
        })
      }
    );
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const rows = await response.json();
    if (!rows.length) throw new Error('Tidak ada data berubah');
    showToast('Data akun disimpan', 'success');
    await fetchAppBugOrders(true);
  } catch (error) {
    showToast('Gagal simpan: ' + error.message, 'error');
  }
}




function appBugButtons(order, base) {
  const statusKey = getStatusKey(order.status);
  const button = function(color, attrs, label) {
    return '<button type="button" class="' + base + ' ' + color + '" ' + attrs + '>' + label + '</button>';
  };
  let html = '';
  if (cleanPhone(order.buyer_whatsapp)) {
    html += button('wa', 'data-chat title="Chat WhatsApp"', '<i class="ri-whatsapp-line"></i>');
  }
  if (base === 'quick-btn') html += button('ghost', 'data-view title="Detail"', '<i class="ri-eye-line"></i>');
  if (statusKey === 'pending') {
    html += button('warning', 'data-status="processing"', '<i class="ri-loader-4-line"></i>');
  }
  if (statusKey === 'pending' || statusKey === 'processing') {
    html += button('success', 'data-status="success"', '<i class="ri-check-line"></i>') +
      button('danger', 'data-status="failed"', '<i class="ri-close-line"></i>');
  } else {
    html += button(base === 'quick-btn' ? 'blue' : 'primary', 'data-status="processing"', '<i class="ri-refresh-line"></i>');
  }
  return html;
}




function renderAppBugOrders() {
  const list = document.getElementById('pesananAppBugList');
  if (!list) return;
  const orders = appBugCurrentFilter === 'all'
    ? appBugOrders
    : appBugOrders.filter(function(order) { return order.status === appBugCurrentFilter; });
  if (!orders.length) {
    list.innerHTML = '<div class="panel-empty">Tidak ada pesanan apk bug.</div>';
    return;
  }
  list.innerHTML = orders.map(function(order) {
    const statusKey = getAppBugStatusKey(order.status);
    const time = order.created_at ? formatDateTime(order.created_at) : '-';
    return [
      '<div class="order-card ' + statusKey + '" data-appbug-id="' + escapeHtml(order.order_id) + '">',
      '<div class="order-header">',
      '<span class="order-code">' + escapeHtml(order.order_id) + '</span>',
      '<span class="order-badge badge-' + statusKey + '"><i class="' + getStatusIcon(order.status) + '"></i> ' + getAppBugStatusLabel(order.status) + '</span>',
      '</div>',
      '<div class="order-buyer"><i class="ri-user-3-line"></i><span><strong>' + escapeHtml(order.buyer_username || 'Tidak diketahui') + '</strong></span></div>',
      '<div class="order-meta">',
      '<div class="order-meta-item"><span class="order-meta-label">Produk</span><span class="order-meta-value">' + escapeHtml(order.product_name || '-') + '</span></div>',
      '<div class="order-meta-item"><span class="order-meta-label">Varian</span><span class="order-meta-value">' + escapeHtml(order.variant_name || '-') + '</span></div>',
      '<div class="order-meta-item"><span class="order-meta-label">Target</span><span class="order-meta-value">' + escapeHtml(order.target_number || '-') + '</span></div>',
      '<div class="order-meta-item"><span class="order-meta-label">WhatsApp</span><span class="order-meta-value">' + escapeHtml(order.buyer_whatsapp || '-') + '</span></div>',
      '<div class="order-meta-item"><span class="order-meta-label">Telegram</span><span class="order-meta-value">' + escapeHtml(order.buyer_telegram || '-') + '</span></div>',
      '<div class="order-meta-item"><span class="order-meta-label">Harga</span><span class="order-meta-value">' + formatRupiahFull(order.harga) + '</span></div>',
      '<div class="order-meta-item"><span class="order-meta-label">Waktu</span><span class="order-meta-value">' + escapeHtml(time) + '</span></div>',
      '</div>',
      '<div class="order-quick-actions">' + appBugButtons(order, 'quick-btn') + '</div>',
      '</div>'
    ].join('');
  }).join('');
}





function openAppBugDetail(order) {
  const modal = document.getElementById('detailModal');
  if (!modal) return;
  const statusKey = getAppBugStatusKey(order.status);
  const item = function(label, value, full) {
    return '<div class="detail-item' + (full ? ' full' : '') + '"><span class="detail-item-label">' + label + '</span>' + value + '</div>';
  };
  const text = function(value) {
    return '<span class="detail-item-value">' + escapeHtml(value) + '</span>';
  };
    const deliveryUser = order.delivery_username || order.target_username || '';
  const deliveryPass = order.delivery_password || order.target_password || '';
  const deliveryTg = order.delivery_telegram || order.buyer_telegram || '';
  
  
  document.getElementById('modalOrderCode').textContent = order.order_id || '-';
  document.getElementById('modalBody').innerHTML = [
    '<div class="detail-section">',
    '<div class="detail-section-title"><i class="ri-information-line"></i> Info Pesanan</div>',
    '<div class="detail-grid">',
    item('Status', '<span class="badge-status status-' + statusKey + '">' + getAppBugStatusLabel(order.status) + '</span>', true),
    item('Order ID', makeCopyable(order.order_id || '-'), true),
    item('Waktu', text(formatDateTime(order.created_at))),
    item('Harga', text(formatRupiahFull(order.harga))),
    '</div></div>',

    '<div class="detail-section">',
    '<div class="detail-section-title"><i class="ri-bug-line"></i> Produk</div>',
    '<div class="detail-grid">',
    item('Produk', text(order.product_name || '-'), true),
    item('Varian', text(order.variant_name || '-'), true),
        item('Target', makeCopyable(order.target_number || order.target_username || '-'), true),
    item('Catatan', text(order.notes || '-'), true),
    '</div></div>',

    '<div class="detail-section">',
    '<div class="detail-section-title"><i class="ri-user-line"></i> Pembeli</div>',
    '<div class="detail-grid">',
    item('Username', makeCopyable(order.buyer_username || '-')),
    item('WhatsApp', makeCopyable(order.buyer_whatsapp || '-')),
    item('Email', makeCopyable(order.buyer_email || '-')),
    item('Telegram', makeCopyable(order.buyer_telegram || '-')),
    '</div></div>',

    '<div class="detail-section">',
    '<div class="detail-section-title"><i class="ri-key-2-line"></i> Data Akun (kirim ke pembeli)</div>',
    '<div class="detail-grid">',
    '<div class="detail-item full"><span class="detail-item-label">Username</span><input type="text" id="appBugDeliveryUser" class="detail-input" value="' + escapeHtml(deliveryUser) + '" placeholder="Username akun"></div>',
    '<div class="detail-item full"><span class="detail-item-label">Password</span><input type="text" id="appBugDeliveryPass" class="detail-input" value="' + escapeHtml(deliveryPass) + '" placeholder="Password akun"></div>',
    '<div class="detail-item full"><span class="detail-item-label">Telegram</span><input type="text" id="appBugDeliveryTg" class="detail-input" value="' + escapeHtml(deliveryTg) + '" placeholder="@username telegram"></div>',
    '</div>',
    '<button type="button" class="action-btn primary" id="appBugSaveDeliveryBtn" style="width:100%;margin-top:10px;"><i class="ri-save-line"></i> Simpan Data Akun</button>',
    '</div>',

    '<div class="detail-actions" id="appBugDetailActions" data-appbug-id="' + escapeHtml(order.order_id) + '">',
    appBugButtons(order, 'action-btn'),
    '</div>'
  ].join('');

  modal.classList.add('show');
  if (typeof attachCopyListeners === 'function') attachCopyListeners();

  const saveBtn = document.getElementById('appBugSaveDeliveryBtn');
  if (saveBtn) {
    saveBtn.onclick = function() {
      saveAppBugDelivery(order.order_id);
    };
  }
}


function setupAppBugActions() {
  const list = document.getElementById('pesananAppBugList');
  const modalBody = document.getElementById('modalBody');

  async function handleClick(e) {
    const card = e.target.closest('[data-appbug-id]');
    if (!card) return;
    const order = appBugOrders.find(function(o) {
      return o.order_id === card.dataset.appbugId;
    });
    if (!order) return;

    const button = e.target.closest('button');
    if (!button) {
      if (card.classList.contains('order-card')) openAppBugDetail(order);
      return;
    }
    if (button.hasAttribute('data-view')) {
      openAppBugDetail(order);
    } else if (button.hasAttribute('data-chat')) {
      window.open('https://wa.me/' + cleanPhone(order.buyer_whatsapp), '_blank');
    } else if (button.dataset.status) {
      if (!card.classList.contains('order-card')) closeModal();
      await updateAppBugStatus(order.order_id, button.dataset.status);
    }
  }

  if (list) list.addEventListener('click', handleClick);
  if (modalBody) modalBody.addEventListener('click', handleClick);
}


function setupPanelActions() {
  const list = document.getElementById('pesananPanelList');
  const modalBody = document.getElementById('modalBody');
  async function handleClick(e) {
    const card = e.target.closest('[data-panel-id]');
    if (!card) return;
    const order = panelOrders.find(function(o) { return o.order_id === card.dataset.panelId; });
    if (!order) return;
    const button = e.target.closest('button');
    if (!button) {
      if (card.classList.contains('order-card')) openPanelDetail(order);
      return;
    }
    if (button.hasAttribute('data-view')) openPanelDetail(order);
    else if (button.hasAttribute('data-send')) sendPanelData(order);
    else if (button.hasAttribute('data-chat')) window.open('https://wa.me/' + cleanPhone(order.whatsapp), '_blank');
    else if (button.dataset.status) {
      if (!card.classList.contains('order-card')) closeModal();
      await updatePanelStatus(order.order_id, button.dataset.status);
    }
  }
  if (list) list.addEventListener('click', handleClick);
  if (modalBody) modalBody.addEventListener('click', handleClick);
}

function getDateRangeOrders(range) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let startDate, endDate;
  if (range === 'today') {
    startDate = today;
    endDate = new Date(today);
    endDate.setDate(endDate.getDate() + 1);
  } else if (range === '7d') {
    startDate = new Date(today);
    startDate.setDate(startDate.getDate() - 6);
    endDate = new Date(today);
    endDate.setDate(endDate.getDate() + 1);
  } else {
    startDate = new Date(today);
    startDate.setDate(startDate.getDate() - 29);
    endDate = new Date(today);
    endDate.setDate(endDate.getDate() + 1);
  }
  return allOrders.filter(function(o) {
    if (!o.created_at) return false;
    const d = new Date(o.created_at);
    if (isNaN(d.getTime())) return false;
    return d >= startDate && d < endDate;
  });
}

function getPreviousPeriodOrders(range) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let startDate, endDate;
  if (range === 'today') {
    startDate = new Date(today);
    startDate.setDate(startDate.getDate() - 1);
    endDate = new Date(today);
  } else if (range === '7d') {
    startDate = new Date(today);
    startDate.setDate(startDate.getDate() - 13);
    endDate = new Date(today);
    endDate.setDate(endDate.getDate() - 6);
  } else {
    startDate = new Date(today);
    startDate.setDate(startDate.getDate() - 59);
    endDate = new Date(today);
    endDate.setDate(endDate.getDate() - 29);
  }
  return allOrders.filter(function(o) {
    if (!o.created_at) return false;
    const d = new Date(o.created_at);
    if (isNaN(d.getTime())) return false;
    return d >= startDate && d < endDate;
  });
}

function calcChange(current, previous) {
  if (previous === 0 && current === 0) return { percent: 0, direction: 'equal' };
  if (previous === 0) return { percent: 100, direction: 'up' };
  const diff = ((current - previous) / previous) * 100;
  return {
    percent: Math.abs(Math.round(diff)),
    direction: diff > 0 ? 'up' : (diff < 0 ? 'down' : 'equal')
  };
}

function updateCompare() {
  const current = getDateRangeOrders(currentCompareRange);
  const previous = getPreviousPeriodOrders(currentCompareRange);
  const currCount = current.length;
  const prevCount = previous.length;
  const currRev = current
    .filter(function(o) { return getStatusKey(o.status) === 'completed'; })
    .reduce(function(s, o) { return s + (Number(o.total_price) || 0); }, 0);
  const prevRev = previous
    .filter(function(o) { return getStatusKey(o.status) === 'completed'; })
    .reduce(function(s, o) { return s + (Number(o.total_price) || 0); }, 0);
  const countChange = calcChange(currCount, prevCount);
  const revChange = calcChange(currRev, prevRev);
  const compareText = document.getElementById('compareText');
  if (compareText) {
    const arrow = countChange.direction === 'up' ? '↑' : (countChange.direction === 'down' ? '↓' : '→');
    const revArrow = revChange.direction === 'up' ? '↑' : (revChange.direction === 'down' ? '↓' : '→');
    compareText.innerHTML = currCount + ' pesanan ' + arrow + ' ' + countChange.percent + '% · ' +
      formatRupiah(currRev) + ' ' + revArrow + ' ' + revChange.percent + '%';
  }
  updateHeroTrends(current, previous);
}

function updateHeroTrends(current, previous) {
  const currCompleted = current.filter(function(o) { return getStatusKey(o.status) === 'completed'; }).length;
  const prevCompleted = previous.filter(function(o) { return getStatusKey(o.status) === 'completed'; }).length;
  const currPending = current.filter(function(o) { return getStatusKey(o.status) === 'pending'; }).length;
  const prevPending = previous.filter(function(o) { return getStatusKey(o.status) === 'pending'; }).length;
  const currRev = current
    .filter(function(o) { return getStatusKey(o.status) === 'completed'; })
    .reduce(function(s, o) { return s + (Number(o.total_price) || 0); }, 0);
  const prevRev = previous
    .filter(function(o) { return getStatusKey(o.status) === 'completed'; })
    .reduce(function(s, o) { return s + (Number(o.total_price) || 0); }, 0);
  setTrend('statTotalTrend', calcChange(current.length, previous.length));
  setTrend('statPendingTrend', calcChange(currPending, prevPending));
  setTrend('statSuccessTrend', calcChange(currCompleted, prevCompleted));
  setTrend('statRevenueTrend', calcChange(currRev, prevRev));
}

function setTrend(id, change) {
  const el = document.getElementById(id);
  if (!el) return;
  const icon = change.direction === 'up' ? 'ri-arrow-up-line' :
    change.direction === 'down' ? 'ri-arrow-down-line' : 'ri-arrow-right-line';
  el.className = 'stat-trend ' + change.direction;
  el.innerHTML = '<i class="' + icon + '"></i><span>' + change.percent + '%</span>';
}

function updateStats() {
  const total = allOrders.length;
  const pending = allOrders.filter(function(o) { return getStatusKey(o.status) === 'pending'; }).length;
  const completed = allOrders.filter(function(o) { return getStatusKey(o.status) === 'completed'; }).length;
  const revenue = allOrders
    .filter(function(o) { return getStatusKey(o.status) === 'completed'; })
    .reduce(function(sum, o) { return sum + (Number(o.total_price) || 0); }, 0);
  const statTotal = document.getElementById('statTotal');
  const statPending = document.getElementById('statPending');
  const statSuccess = document.getElementById('statSuccess');
  const statRevenue = document.getElementById('statRevenue');
  if (statTotal) statTotal.textContent = total;
  if (statPending) statPending.textContent = pending;
  if (statSuccess) statSuccess.textContent = completed;
  if (statRevenue) statRevenue.textContent = formatRupiah(revenue);
}

function showError() {
  const loadingState = document.getElementById('loadingState');
  if (loadingState) loadingState.classList.remove('show');
  const emptyState = document.getElementById('emptyState');
  if (emptyState) {
    emptyState.classList.add('show');
    emptyState.querySelector('i').className = 'ri-error-warning-line';
    emptyState.querySelector('p').textContent = 'Gagal memuat data';
    emptyState.querySelector('span').textContent = 'Periksa koneksi internet';
  }
}

function getOrderCategory(order) {
  const notes = String(order.notes || '').toLowerCase();
  const product = String(order.product_name || '').toLowerCase();
  const type = String(order.type || '').toLowerCase();
  if (type === 'bug_service' || notes.includes('jasa bug') || product.includes('jasa bug')) return 'bug';
  if (type === 'bug_mantax' || notes.includes('aplikasi bug') || notes.includes('mantax') || product.includes('mantax')) return 'appbug';
  return 'produk';
}

function renderAll() {
  updateStats();
  applyFilter();
}

function applyFilter() {
  const searchInput = document.getElementById('searchInput');
  const dateFromEl = document.getElementById('dateFrom');
  const dateToEl = document.getElementById('dateTo');
  const sortSelectEl = document.getElementById('sortSelect');
  const searchTerm = searchInput ? searchInput.value.toLowerCase().trim() : '';
  const dateFrom = dateFromEl ? dateFromEl.value : '';
  const dateTo = dateToEl ? dateToEl.value : '';
  const sortBy = sortSelectEl ? sortSelectEl.value : 'newest';
  filteredOrders = allOrders.filter(function(order) {
    if (getOrderCategory(order) !== activeOrderSection) return false;
    const statusKey = getStatusKey(order.status);
    if (currentFilter !== 'all' && statusKey !== currentFilter) return false;
    if (searchTerm) {
      const searchStr = [
        order.order_code, order.id, order.buyer_name, order.buyer_account,
        order.product_name, order.account_email, order.phone_number, order.telegram_name
      ].filter(Boolean).join(' ').toLowerCase();
      if (searchStr.indexOf(searchTerm) === -1) return false;
    }
    if (dateFrom || dateTo) {
      const orderDate = order.created_at ? new Date(order.created_at) : null;
      if (orderDate && !isNaN(orderDate.getTime())) {
        const orderDateStr = orderDate.toISOString().slice(0, 10);
        if (dateFrom && orderDateStr < dateFrom) return false;
        if (dateTo && orderDateStr > dateTo) return false;
      }
    }
    return true;
  });
  filteredOrders.sort(function(a, b) {
    const priceA = Number(a.total_price) || 0;
    const priceB = Number(b.total_price) || 0;
    const dateA = new Date(a.created_at || 0).getTime();
    const dateB = new Date(b.created_at || 0).getTime();
    switch (sortBy) {
      case 'oldest': return dateA - dateB;
      case 'priceHigh': return priceB - priceA;
      case 'priceLow': return priceA - priceB;
      default: return dateB - dateA;
    }
  });
  currentPage = 1;
  renderList();
}

function getOrderActionButtons(order) {
  const statusKey = getStatusKey(order.status);
  const waNumber = (order.phone_number || '').replace(/\D/g, '');
  const orderId = escapeHtml(order.id);
  let waBtn = '';
  if (waNumber && waNumber.length >= 10) {
    let cleanWA = waNumber;
    if (cleanWA.startsWith('0')) cleanWA = '62' + cleanWA.slice(1);
    if (!cleanWA.startsWith('62')) cleanWA = '62' + cleanWA;
    waBtn = '<button type="button" class="quick-btn wa" data-wa="' + cleanWA + '" data-order-id="' + orderId + '"><i class="ri-whatsapp-line"></i></button>';
  }
  if (statusKey === 'pending') {
    return waBtn +
      '<button type="button" class="quick-btn warning" data-action="processing" data-order-id="' + orderId + '"><i class="ri-loader-4-line"></i></button>' +
      '<button type="button" class="quick-btn success" data-action="completed" data-order-id="' + orderId + '"><i class="ri-check-line"></i></button>';
  } else if (statusKey === 'processing') {
    return waBtn +
      '<button type="button" class="quick-btn success" data-action="completed" data-order-id="' + orderId + '"><i class="ri-check-line"></i></button>' +
      '<button type="button" class="quick-btn danger" data-action="cancelled" data-order-id="' + orderId + '"><i class="ri-close-line"></i></button>';
  } else {
    return waBtn +
      '<button type="button" class="quick-btn blue" data-action="processing" data-order-id="' + orderId + '"><i class="ri-refresh-line"></i></button>' +
      '<button type="button" class="quick-btn ghost" data-action="view" data-order-id="' + orderId + '"><i class="ri-eye-line"></i></button>';
  }
}

function renderList() {
  const loadingState = document.getElementById('loadingState');
  const emptyState = document.getElementById('emptyState');
  const orderList = document.getElementById('orderList');
  const pagination = document.getElementById('pagination');
  if (loadingState) loadingState.classList.remove('show');
  if (!orderList) return;
  if (filteredOrders.length === 0) {
    if (emptyState) {
      emptyState.classList.add('show');
      emptyState.querySelector('i').className = 'ri-inbox-archive-line';
      emptyState.querySelector('p').textContent = 'Belum ada pesanan';
      emptyState.querySelector('span').textContent = 'Data akan muncul otomatis';
    }
    orderList.innerHTML = '';
    if (pagination) pagination.classList.remove('show');
    updateBulkActions();
    return;
  }
  if (emptyState) emptyState.classList.remove('show');
  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);
  if (currentPage > totalPages) currentPage = totalPages;
  if (currentPage < 1) currentPage = 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const pageOrders = filteredOrders.slice(startIndex, startIndex + itemsPerPage);
  orderList.innerHTML = pageOrders.map(function(order, idx) {
    const statusKey = getStatusKey(order.status);
    const statusLabel = getStatusLabel(order.status);
    const statusIcon = getStatusIcon(order.status);
    const isSelected = selectedOrderIds.has(order.id);
    return '<div class="order-card ' + statusKey + (isSelected ? ' selected' : '') + '" data-order-id="' + escapeHtml(order.id) + '" style="animation-delay:' + (idx * 30) + 'ms">' +
      '<label class="order-card-checkbox" onclick="event.stopPropagation();">' +
      '<input type="checkbox" class="order-checkbox" data-order-id="' + escapeHtml(order.id) + '"' + (isSelected ? ' checked' : '') + '>' +
      '<span class="box"><i class="ri-check-line"></i></span>' +
      '</label>' +
      '<div class="order-header">' +
      '<span class="order-code">' + escapeHtml(order.order_code || '-') + '</span>' +
      '<span class="order-badge badge-' + statusKey + '"><i class="' + statusIcon + '"></i> ' + statusLabel + '</span>' +
      '</div>' +
      '<div class="order-product">' + escapeHtml(order.product_name || 'Produk Digital') + '</div>' +
      '<div class="order-buyer"><i class="ri-user-3-line"></i><span><strong>' + escapeHtml(order.buyer_name || '-') + '</strong></span></div>' +
      '<div class="order-meta">' +
      '<div class="order-meta-item"><span class="order-meta-label">Email</span><span class="order-meta-value mono">' + escapeHtml(order.account_email || '-') + '</span></div>' +
      '<div class="order-meta-item"><span class="order-meta-label">Telepon</span><span class="order-meta-value">' + escapeHtml(order.phone_number || '-') + '</span></div>' +
      '</div>' +
      '<div class="order-footer">' +
      '<span class="order-price">' + formatRupiah(order.total_price || order.sell_price || 0) + '</span>' +
      '<span class="order-time"><i class="ri-time-line"></i> ' + formatDateTime(order.created_at) + '</span>' +
      '</div>' +
      '<div class="order-quick-actions" onclick="event.stopPropagation();">' +
      getOrderActionButtons(order) +
      '</div>' +
      '</div>';
  }).join('');
  orderList.querySelectorAll('.order-card').forEach(function(card) {
    card.addEventListener('click', function(e) {
      if (e.target.closest('.order-card-checkbox')) return;
      if (e.target.closest('.order-quick-actions')) return;
      openDetail(card.dataset.orderId);
    });
  });
  orderList.querySelectorAll('.order-checkbox').forEach(function(cb) {
    cb.addEventListener('change', function(e) {
      e.stopPropagation();
      const id = cb.dataset.orderId;
      if (cb.checked) {
        selectedOrderIds.add(id);
        const card = cb.closest('.order-card');
        if (card) card.classList.add('selected');
      } else {
        selectedOrderIds.delete(id);
        const card = cb.closest('.order-card');
        if (card) card.classList.remove('selected');
      }
      updateSelectAllState();
      updateBulkActions();
    });
  });
  orderList.querySelectorAll('.quick-btn').forEach(function(btn) {
    btn.addEventListener('click', async function(e) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      const action = btn.dataset.action;
      const orderId = btn.dataset.orderId;
      if (btn.dataset.wa) {
        const order = allOrders.find(function(o) { return o.id === orderId; });
        if (!order) return;
        const buyerName = order.buyer_name || 'Customer';
        const orderCode = order.order_code || '';
        const productName = order.product_name || '';
        const message = 'Halo ' + buyerName + '!\n\n' +
          'Berikut pesanan kamu di YussXy Store:\n' +
          'Order: ' + orderCode + '\n' +
          'Produk: ' + productName + '\n\n' +
          'Telah selesai dan berikut data akun kamu\n\n\n' +
          '(diisi admin)\n\n\n' +
          'Terima kasih telah order';
        window.open('https://wa.me/' + btn.dataset.wa + '?text=' + encodeURIComponent(message), '_blank');
        return;
      }
      if (action === 'view') {
        openDetail(orderId);
        return;
      }
      const originalHtml = btn.innerHTML;
      const parent = btn.closest('.order-quick-actions');
      const allBtns = parent ? parent.querySelectorAll('.quick-btn') : [btn];
      allBtns.forEach(function(b) { b.disabled = true; });
      btn.innerHTML = '<div class="spinner" style="width:12px;height:12px;border-width:2px;"></div>';
      try {
        const result = await apiCall('order_update_status', { id: orderId, status: action });
        if (!result.success) throw new Error(result.message || 'Gagal');
        showToast('Status: ' + action, 'success');
        await fetchOrders();
      } catch (err) {
        showToast(err.message || 'Error', 'error');
        allBtns.forEach(function(b) { b.disabled = false; });
        btn.innerHTML = originalHtml;
      }
    });
  });
  if (totalPages > 1 && activeOrderSection !== 'panel') {
    if (pagination) {
      pagination.classList.add('show');
      document.getElementById('pageInfo').textContent = currentPage + ' / ' + totalPages;
      document.getElementById('prevBtn').disabled = currentPage === 1;
      document.getElementById('nextBtn').disabled = currentPage === totalPages;
    }
  } else {
    if (pagination) pagination.classList.remove('show');
  }
  updateSelectAllState();
  updateBulkActions();
}

function updateSelectAllState() {
  const selectAll = document.getElementById('selectAllCheckbox');
  if (!selectAll) return;
  const currentPageOrders = filteredOrders.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const selectedOnPage = currentPageOrders.filter(function(o) { return selectedOrderIds.has(o.id); }).length;
  if (selectedOnPage === 0) {
    selectAll.checked = false;
    selectAll.indeterminate = false;
  } else if (selectedOnPage === currentPageOrders.length) {
    selectAll.checked = true;
    selectAll.indeterminate = false;
  } else {
    selectAll.checked = false;
    selectAll.indeterminate = true;
  }
}

function updateBulkActions() {
  const bulkActions = document.getElementById('bulkActions');
  const bulkCount = document.getElementById('bulkCount');
  if (!bulkActions) return;
  if (selectedOrderIds.size > 0) {
    bulkActions.classList.add('show');
    if (bulkCount) bulkCount.textContent = selectedOrderIds.size;
  } else {
    bulkActions.classList.remove('show');
  }
}

function showConfirm(options) {
  return new Promise(function(resolve) {
    const modal = document.getElementById('confirmModal');
    const icon = document.getElementById('confirmIcon');
    const title = document.getElementById('confirmTitle');
    const message = document.getElementById('confirmMessage');
    const okBtn = document.getElementById('confirmOkBtn');
    const cancelBtn = document.getElementById('confirmCancelBtn');
    if (!modal) { resolve(false); return; }
    icon.className = 'confirm-icon ' + (options.type || 'danger');
    icon.innerHTML = '<i class="' + (options.icon || 'ri-delete-bin-line') + '"></i>';
    title.textContent = options.title || 'Yakin?';
    message.textContent = options.message || 'Aksi ini tidak bisa dibatalkan.';
    okBtn.textContent = options.okText || 'Ya, Lanjut';
    okBtn.className = 'confirm-btn ' + (options.okClass || 'danger');
    modal.classList.add('show');
    function cleanup() {
      modal.classList.remove('show');
      okBtn.removeEventListener('click', onOk);
      cancelBtn.removeEventListener('click', onCancel);
      modal.removeEventListener('click', onOverlay);
      document.removeEventListener('keydown', onEsc);
    }
    function onOk() { cleanup(); resolve(true); }
    function onCancel() { cleanup(); resolve(false); }
    function onOverlay(e) { if (e.target === modal) { cleanup(); resolve(false); } }
    function onEsc(e) { if (e.key === 'Escape') { cleanup(); resolve(false); } }
    okBtn.addEventListener('click', onOk);
    cancelBtn.addEventListener('click', onCancel);
    modal.addEventListener('click', onOverlay);
    document.addEventListener('keydown', onEsc);
  });
}

async function openDetail(orderId) {
  currentOrderId = orderId;
  const modal = document.getElementById('detailModal');
  const modalBody = document.getElementById('modalBody');
  const modalOrderCode = document.getElementById('modalOrderCode');
  if (!modal) return;
  modalBody.innerHTML = '<div style="text-align:center;padding:36px;"><div class="spinner" style="margin:0 auto 14px;"></div><p style="color:var(--muted);font-size:12px;font-weight:700;">Memuat...</p></div>';
  modalOrderCode.textContent = 'Memuat...';
  modal.classList.add('show');
  try {
    const result = await apiCall('order_detail', { id: orderId });
    let orderData = null;
    if (result.success && Array.isArray(result.data) && result.data.length > 0) {
      orderData = result.data[0].order_data || result.data[0];
    } else if (result.success && result.data) {
      orderData = result.data;
    }
    if (!orderData) {
      modalBody.innerHTML = '<div class="empty-state show"><i class="ri-error-warning-line"></i><p>Tidak ditemukan</p></div>';
      return;
    }
    currentOrderData = orderData;
    modalOrderCode.textContent = orderData.order_code || '-';
    renderDetailModal(orderData);
  } catch (error) {
    modalBody.innerHTML = '<div class="empty-state show"><i class="ri-error-warning-line"></i><p>Gagal memuat</p><span>' + escapeHtml(error.message) + '</span></div>';
  }
}

function makeCopyable(value) {
  if (!value || value === '-') return '<span class="detail-item-value">-</span>';
  return '<span class="detail-item-value copyable" data-copy="' + escapeHtml(value) + '">' + escapeHtml(value) + '</span>';
}

function renderDetailModal(order) {
  const modalBody = document.getElementById('modalBody');
  const statusKey = getStatusKey(order.status);
  const statusLabel = getStatusLabel(order.status);
  const statusIcon = getStatusIcon(order.status);
  const waNumber = (order.phone_number || '').replace(/\D/g, '');
  let actionsHtml = '';
  if (statusKey === 'pending') {
    actionsHtml =
      '<button type="button" class="action-btn warning" data-action="processing"><i class="ri-loader-4-line"></i> Proses</button>' +
      '<button type="button" class="action-btn success" data-action="completed"><i class="ri-check-line"></i> Selesai</button>' +
      '<button type="button" class="action-btn danger" data-action="cancelled"><i class="ri-close-line"></i> Batal</button>';
  } else if (statusKey === 'processing') {
    actionsHtml =
      '<button type="button" class="action-btn success" data-action="completed"><i class="ri-check-line"></i> Selesai</button>' +
      '<button type="button" class="action-btn danger" data-action="cancelled"><i class="ri-close-line"></i> Batal</button>';
  } else {
    actionsHtml =
      '<button type="button" class="action-btn primary" data-action="processing"><i class="ri-refresh-line"></i> Buka Lagi</button>' +
      '<button type="button" class="action-btn ghost" data-action="delete"><i class="ri-delete-bin-line"></i> Hapus</button>';
  }
  if (waNumber && waNumber.length >= 10) {
    let cleanWA = waNumber;
    if (cleanWA.startsWith('0')) cleanWA = '62' + cleanWA.slice(1);
    if (!cleanWA.startsWith('62')) cleanWA = '62' + cleanWA;
    actionsHtml = '<button type="button" class="action-btn wa" data-wa="' + cleanWA + '"><i class="ri-whatsapp-line"></i></button>' + actionsHtml;
  }
  modalBody.innerHTML =
    '<div class="detail-section">' +
    '<div class="detail-section-title"><i class="ri-information-line"></i> Info Pesanan</div>' +
    '<div class="detail-grid">' +
    '<div class="detail-item full"><span class="detail-item-label">Status</span><span class="badge-status status-' + statusKey + '"><i class="' + statusIcon + '"></i> ' + statusLabel + '</span></div>' +
    '<div class="detail-item"><span class="detail-item-label">Kode Order</span>' + makeCopyable(order.order_code) + '</div>' +
    '<div class="detail-item"><span class="detail-item-label">Tanggal</span><span class="detail-item-value">' + formatDateTime(order.created_at) + '</span></div>' +
    '<div class="detail-item full"><span class="detail-item-label">Produk</span><span class="detail-item-value">' + escapeHtml(order.product_name || '-') + '</span></div>' +
    '</div></div>' +
    '<div class="detail-section">' +
    '<div class="detail-section-title"><i class="ri-user-line"></i> Pembeli</div>' +
    '<div class="detail-grid">' +
    '<div class="detail-item"><span class="detail-item-label">Nama</span><span class="detail-item-value">' + escapeHtml(order.buyer_name || '-') + '</span></div>' +
    '<div class="detail-item"><span class="detail-item-label">Akun</span>' + makeCopyable(order.buyer_account) + '</div>' +
    '<div class="detail-item"><span class="detail-item-label">Telegram</span><span class="detail-item-value">' + escapeHtml(order.telegram_name || '-') + '</span></div>' +
    '<div class="detail-item"><span class="detail-item-label">Telepon</span>' + makeCopyable(order.phone_number) + '</div>' +
    '</div></div>' +
    '<div class="detail-section">' +
    '<div class="detail-section-title"><i class="ri-key-2-line"></i> Akun</div>' +
    '<div class="detail-grid">' +
    '<div class="detail-item full"><span class="detail-item-label">Email</span>' + makeCopyable(order.account_email) + '</div>' +
    '<div class="detail-item full"><span class="detail-item-label">Password</span>' +
    (order.account_password ? '<span class="detail-item-value password copyable" data-copy="' + escapeHtml(order.account_password) + '">' + escapeHtml(order.account_password) + '</span>' : '<span class="detail-item-value">-</span>') +
    '</div></div></div>' +
    '<div class="detail-section">' +
    '<div class="detail-section-title"><i class="ri-money-dollar-circle-line"></i> Harga</div>' +
    '<div class="detail-grid">' +
    '<div class="detail-item"><span class="detail-item-label">Harga Jual</span><span class="detail-item-value money">' + formatRupiahFull(order.sell_price || 0) + '</span></div>' +
    '<div class="detail-item"><span class="detail-item-label">Jumlah</span><span class="detail-item-value">' + (order.quantity || 1) + 'x</span></div>' +
    '<div class="detail-item full"><span class="detail-item-label">Total</span><span class="detail-item-value money">' + formatRupiahFull(order.total_price || 0) + '</span></div>' +
    '</div></div>' +
    (order.notes ? '<div class="detail-section"><div class="detail-section-title"><i class="ri-file-text-line"></i> Catatan</div><div class="detail-item full"><span class="detail-item-value">' + escapeHtml(order.notes) + '</span></div></div>' : '') +
    '<div class="detail-actions" id="detailActions">' + actionsHtml + '</div>';
  attachActionListeners();
  attachCopyListeners();
}

function attachActionListeners() {
  const container = document.getElementById('detailActions');
  if (!container) return;
  container.querySelectorAll('.action-btn').forEach(function(btn) {
    btn.addEventListener('click', async function(e) {
      e.preventDefault();
      e.stopPropagation();
      if (btn.dataset.wa) {
        const buyerName = (currentOrderData && currentOrderData.buyer_name) || 'Customer';
        const orderCode = (currentOrderData && currentOrderData.order_code) || '';
        const productName = (currentOrderData && currentOrderData.product_name) || '';
        const message = 'Halo ' + buyerName + '!\n\n' +
          'Berikut pesanan kamu di YussXy Store:\n' +
          'Order: ' + orderCode + '\n' +
          'Produk: ' + productName + '\n\n' +
          'Telah selesai dan berikut data akun kamu\n\n\n' +
          '(diisi admin)\n\n\n' +
          'Terima kasih telah order';
        window.open('https://wa.me/' + btn.dataset.wa + '?text=' + encodeURIComponent(message), '_blank');
        return;
      }
      const action = btn.dataset.action;
      const allBtns = container.querySelectorAll('.action-btn');
      allBtns.forEach(function(b) { b.disabled = true; });
      try {
        if (action === 'delete') await handleDelete();
        else await handleUpdateStatus(action);
      } catch (error) {
        showToast(error.message || 'Error', 'error');
        allBtns.forEach(function(b) { b.disabled = false; });
      }
    });
  });
}

function attachCopyListeners() {
  document.querySelectorAll('.copyable').forEach(function(el) {
    el.addEventListener('click', function(e) {
      e.stopPropagation();
      const value = el.dataset.copy;
      if (!value) return;
      navigator.clipboard.writeText(value).then(function() {
        el.classList.add('copied');
        showToast('Tersalin!', 'success');
        setTimeout(function() { el.classList.remove('copied'); }, 1400);
      }).catch(function() { showToast('Gagal menyalin', 'error'); });
    });
  });
}

async function handleUpdateStatus(newStatus) {
  if (!currentOrderId) return;
  const result = await apiCall('order_update_status', { id: currentOrderId, status: newStatus });
  if (!result.success) throw new Error(result.message || 'Gagal');
  showToast('Status: ' + newStatus, 'success');
  closeModal();
  await fetchOrders();
}

async function handleDelete() {
  if (!currentOrderId) return;
  const ok = await showConfirm({
    type: 'danger',
    icon: 'ri-delete-bin-line',
    title: 'Hapus Pesanan?',
    message: 'Pesanan ini akan dihapus permanen.',
    okText: 'Ya, Hapus'
  });
  if (!ok) {
    const container = document.getElementById('detailActions');
    if (container) container.querySelectorAll('.action-btn').forEach(function(b) { b.disabled = false; });
    return;
  }
  const result = await apiCall('order_delete', { id: currentOrderId });
  if (!result.success) throw new Error(result.message || 'Gagal');
  showToast('Pesanan dihapus', 'success');
  closeModal();
  await fetchOrders();
}

function closeModal() {
  const modal = document.getElementById('detailModal');
  if (modal) modal.classList.remove('show');
  currentOrderId = null;
  currentOrderData = null;
}

async function bulkDelete() {
  if (selectedOrderIds.size === 0) return;
  const ok = await showConfirm({
    type: 'danger',
    icon: 'ri-delete-bin-line',
    title: 'Hapus ' + selectedOrderIds.size + ' Pesanan?',
    message: 'Semua pesanan terpilih akan dihapus permanen.',
    okText: 'Ya, Hapus Semua'
  });
  if (!ok) return;
  const ids = Array.from(selectedOrderIds);
  let successCount = 0;
  let failCount = 0;
  const bulkBtn = document.getElementById('bulkDeleteBtn');
  if (bulkBtn) {
    bulkBtn.disabled = true;
    bulkBtn.innerHTML = '<div class="spinner" style="width:12px;height:12px;border-width:2px;"></div>';
  }
  for (let i = 0; i < ids.length; i++) {
    try {
      const result = await apiCall('order_delete', { id: ids[i] });
      if (result.success) successCount++;
      else failCount++;
    } catch (e) { failCount++; }
  }
  selectedOrderIds.clear();
  if (bulkBtn) {
    bulkBtn.disabled = false;
    bulkBtn.innerHTML = '<i class="ri-delete-bin-line"></i>';
  }
  if (failCount === 0) showToast(successCount + ' pesanan dihapus', 'success');
  else showToast(successCount + ' dihapus, ' + failCount + ' gagal', 'error');
  await fetchOrders();
}

async function bulkComplete() {
  if (selectedOrderIds.size === 0) return;
  const ok = await showConfirm({
    type: 'warning',
    icon: 'ri-check-line',
    title: 'Selesaikan ' + selectedOrderIds.size + ' Pesanan?',
    message: 'Semua pesanan terpilih akan ditandai selesai.',
    okText: 'Ya, Selesaikan',
    okClass: 'success'
  });
  if (!ok) return;
  const ids = Array.from(selectedOrderIds);
  let successCount = 0;
  let failCount = 0;
  const bulkBtn = document.getElementById('bulkCompleteBtn');
  if (bulkBtn) {
    bulkBtn.disabled = true;
    bulkBtn.innerHTML = '<div class="spinner" style="width:12px;height:12px;border-width:2px;"></div>';
  }
  for (let i = 0; i < ids.length; i++) {
    try {
      const result = await apiCall('order_update_status', { id: ids[i], status: 'completed' });
      if (result.success) successCount++;
      else failCount++;
    } catch (e) { failCount++; }
  }
  selectedOrderIds.clear();
  if (bulkBtn) {
    bulkBtn.disabled = false;
    bulkBtn.innerHTML = '<i class="ri-check-line"></i>';
  }
  if (failCount === 0) showToast(successCount + ' pesanan selesai', 'success');
  else showToast(successCount + ' selesai, ' + failCount + ' gagal', 'error');
  await fetchOrders();
}


function startPolling() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = setInterval(function() {
    fetchOrders(true);
    if (activeOrderSection === 'panel') fetchPanelOrders(true);
    if (activeOrderSection === 'appbug') fetchAppBugOrders(true);
  }, POLL_INTERVAL);
}

function stopPolling() {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
}

async function loadStats() {
  const statsBody = document.getElementById('statsBody');
  if (!statsBody) return;
  statsBody.innerHTML = '<div class="stats-loading"><div class="spinner"></div><p>Memuat...</p></div>';
  try {
    const summaryRes = await apiCall('order_summary');
    const dailyRes = await apiCall('order_daily');
    renderStats(summaryRes, dailyRes);
  } catch (error) {
    statsBody.innerHTML = '<div class="stats-empty"><i class="ri-error-warning-line"></i><p>Gagal</p><span>' + escapeHtml(error.message) + '</span></div>';
  }
}

function renderStats(summaryRes, dailyRes) {
  const statsBody = document.getElementById('statsBody');
  const summary = (summaryRes && summaryRes.success && summaryRes.data) ? summaryRes.data : {};
  const daily = (dailyRes && dailyRes.success && Array.isArray(dailyRes.data)) ? dailyRes.data : [];
  const totalOrders = summary.total_orders || 0;
  const pendingOrders = summary.pending_orders || 0;
  const processingOrders = summary.processing_orders || 0;
  const completedOrders = summary.completed_orders || 0;
  const cancelledOrders = summary.cancelled_orders || 0;
  const totalRevenue = summary.total_revenue || 0;
  const uniqueBuyers = summary.unique_buyers || 0;
  let html = '<div class="stats-summary-grid">' +
    '<div class="stats-summary-item"><div class="stats-summary-icon blue"><i class="ri-shopping-bag-3-line"></i></div><div class="stats-summary-info"><span class="stats-summary-label">Total Pesanan</span><span class="stats-summary-value">' + totalOrders + '</span></div></div>' +
    '<div class="stats-summary-item"><div class="stats-summary-icon purple"><i class="ri-user-line"></i></div><div class="stats-summary-info"><span class="stats-summary-label">Pembeli Unik</span><span class="stats-summary-value">' + uniqueBuyers + '</span></div></div>' +
    '<div class="stats-summary-item full"><div class="stats-summary-icon green"><i class="ri-money-dollar-circle-line"></i></div><div class="stats-summary-info"><span class="stats-summary-label">Total Revenue</span><span class="stats-summary-value money">' + formatRupiahFull(totalRevenue) + '</span></div></div>' +
    '</div>';
  html += '<div class="stats-section-title"><i class="ri-pie-chart-2-line"></i> Status Pesanan</div><div class="stats-progress-list">';
  const statusItems = [
    { label: 'Pending', count: pendingOrders, color: 'amber' },
    { label: 'Proses', count: processingOrders, color: 'blue' },
    { label: 'Selesai', count: completedOrders, color: 'green' },
    { label: 'Batal', count: cancelledOrders, color: 'red' }
  ];
  const maxCount = Math.max(totalOrders, 1);
  statusItems.forEach(function(item) {
    const percent = totalOrders > 0 ? (item.count / maxCount) * 100 : 0;
    html += '<div class="stats-progress-item">' +
      '<div class="stats-progress-header"><span class="stats-progress-label">' + item.label + '</span><span class="stats-progress-count">' + item.count + '</span></div>' +
      '<div class="stats-progress-bar"><div class="stats-progress-fill ' + item.color + '" style="width:' + percent + '%"></div></div>' +
      '</div>';
  });
  html += '</div>';
  if (daily.length > 0) {
    const recentDaily = daily.slice(0, 10);
    html += '<div class="stats-section-title"><i class="ri-calendar-line"></i> Harian (10 Hari Terakhir)</div><div class="stats-daily-list">';
    recentDaily.forEach(function(day) {
      const dateObj = new Date(day.purchase_date);
      const dateStr = isNaN(dateObj.getTime())
        ? day.purchase_date
        : dateObj.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
      html += '<div class="stats-daily-item">' +
        '<div class="stats-daily-date"><strong>' + escapeHtml(dateStr) + '</strong><span>' + (day.total_orders || 0) + ' pesanan · ' + (day.completed || 0) + ' selesai</span></div>' +
        '<div class="stats-daily-meta"><div class="stats-daily-meta-item"><span>Revenue</span><strong class="money">' + formatRupiah(day.daily_revenue || 0) + '</strong></div></div>' +
        '</div>';
    });
    html += '</div>';
  } else {
    html += '<div class="stats-section-title"><i class="ri-calendar-line"></i> Statistik Harian</div><div class="stats-empty"><i class="ri-calendar-off-line"></i><p>Belum ada data</p><span>Menunggu transaksi</span></div>';
  }
  statsBody.innerHTML = html;
}

function setupTheme() {
  const savedTheme = localStorage.getItem(STORAGE.theme) || 'light';
  if (savedTheme === 'dark') document.body.classList.add('dark');
  updateThemeButton();
}

function toggleTheme() {
  const isDark = document.body.classList.toggle('dark');
  localStorage.setItem(STORAGE.theme, isDark ? 'dark' : 'light');
  updateThemeButton();
}

function updateThemeButton() {
  const btn = document.getElementById('darkModeBtn');
  if (!btn) return;
  const icon = btn.querySelector('i');
  if (icon) icon.className = document.body.classList.contains('dark') ? 'ri-sun-line' : 'ri-moon-line';
}

function setupSoundBtn() {
  const btn = document.getElementById('soundBtn');
  if (!btn) return;
  const saved = localStorage.getItem(STORAGE.sound);
  const isActive = saved !== 'false';
  updateSoundIcon(isActive);
  btn.addEventListener('click', function() {
    const active = !btn.classList.contains('off');
    localStorage.setItem(STORAGE.sound, active ? 'false' : 'true');
    updateSoundIcon(!active);
    showToast('Suara ' + (!active ? 'ON' : 'OFF'), !active ? 'success' : 'info');
  });
}

function updateSoundIcon(active) {
  const btn = document.getElementById('soundBtn');
  if (!btn) return;
  const icon = btn.querySelector('i');
  if (active) {
    btn.classList.remove('off');
    if (icon) icon.className = 'ri-volume-up-line';
  } else {
    btn.classList.add('off');
    if (icon) icon.className = 'ri-volume-mute-line';
  }
}

function setupCompareTabs() {
  const tabs = document.querySelectorAll('.compare-tab');
  const saved = localStorage.getItem(STORAGE.compareRange);
  if (saved) {
    currentCompareRange = saved;
    tabs.forEach(function(t) { t.classList.toggle('active', t.dataset.range === saved); });
  }
  tabs.forEach(function(tab) {
    tab.addEventListener('click', function() {
      tabs.forEach(function(t) { t.classList.remove('active'); });
      tab.classList.add('active');
      currentCompareRange = tab.dataset.range;
      localStorage.setItem(STORAGE.compareRange, currentCompareRange);
      updateCompare();
    });
  });
}

function setupOrderSections() {
  const buttons = document.querySelectorAll('.section-btn');
  const mainIds = ['mainFilterBar', 'mainToolbarBar', 'listContainer', 'pagination'];
  const panelView = document.getElementById('panelOrdersView');
  const appBugView = document.getElementById('appBugOrdersView');
  buttons.forEach(function(button) {
    button.addEventListener('click', function() {
      activeOrderSection = button.dataset.section;
      buttons.forEach(function(item) { item.classList.toggle('active', item === button); });
      const isPanel = activeOrderSection === 'panel';
      const isAppBug = activeOrderSection === 'appbug';
      const hideMain = isPanel || isAppBug;
      mainIds.forEach(function(id) {
        const el = document.getElementById(id);
        if (el) el.style.display = hideMain ? 'none' : '';
      });
      if (panelView) panelView.classList.toggle('show', isPanel);
      if (appBugView) appBugView.classList.toggle('show', isAppBug);
      const bottomNav = document.getElementById('bottomNav');
      if (bottomNav) {
        bottomNav.querySelectorAll('.nav-btn').forEach(function(b) {
          b.classList.toggle('active', b.dataset.nav === 'panel' && isPanel);
        });
      }
      if (isPanel) {
        fetchPanelOrders();
      } else if (isAppBug) {
        fetchAppBugOrders();
      } else {
        selectedOrderIds.clear();
        currentFilter = 'all';
        document.querySelectorAll('#filterChips .chip').forEach(function(chip) {
          chip.classList.toggle('active', chip.dataset.filter === 'all');
        });
        applyFilter();
      }
    });
  });
  const refreshPanel = document.getElementById('refreshPanelBtn');
  if (refreshPanel) refreshPanel.addEventListener('click', function() { fetchPanelOrders(); });
  const refreshAppBug = document.getElementById('refreshAppBugBtn');
  if (refreshAppBug) refreshAppBug.addEventListener('click', function() { fetchAppBugOrders(); });
  document.querySelectorAll('[data-panel-filter]').forEach(function(button) {
    button.addEventListener('click', function() {
      panelCurrentFilter = button.dataset.panelFilter;
      document.querySelectorAll('[data-panel-filter]').forEach(function(item) {
        item.classList.toggle('active', item === button);
      });
      renderPanelOrders();
    });
  });
  document.querySelectorAll('[data-appbug-filter]').forEach(function(button) {
    button.addEventListener('click', function() {
      appBugCurrentFilter = button.dataset.appbugFilter;
      document.querySelectorAll('[data-appbug-filter]').forEach(function(item) {
        item.classList.toggle('active', item === button);
      });
      renderAppBugOrders();
    });
  });
}

function setupBottomNav() {
  const navBtns = document.querySelectorAll('.nav-btn');
  navBtns.forEach(function(btn) {
    btn.addEventListener('click', function() {
      const nav = btn.dataset.nav;
      navBtns.forEach(function(b) { b.classList.toggle('active', b === btn); });
      const sectionBtns = document.querySelectorAll('.section-btn');
      if (nav === 'panel') {
        const panelBtn = document.querySelector('.section-btn[data-section="panel"]');
        if (panelBtn) panelBtn.click();
        return;
      }
      const panelView = document.getElementById('panelOrdersView');
      if (panelView) panelView.classList.remove('show');
      const mainIds = ['mainFilterBar', 'mainToolbarBar', 'listContainer', 'pagination'];
      mainIds.forEach(function(id) {
        const el = document.getElementById(id);
        if (el) el.style.display = '';
      });
      if (nav === 'stats') {
        const statsModal = document.getElementById('statsModal');
        if (statsModal) statsModal.classList.add('show');
        loadStats();
        const ordersBtn = document.querySelector('.nav-btn[data-nav="orders"]');
        if (ordersBtn) ordersBtn.classList.add('active');
        btn.classList.remove('active');
      } else if (nav === 'orders') {
        const firstBtn = document.querySelector('.section-btn[data-section="produk"]');
        if (firstBtn) firstBtn.click();
      }
    });
  });
}


function blockInteractions() {
  document.addEventListener('contextmenu', function(e) { e.preventDefault(); });
  document.addEventListener('dragstart', function(e) { e.preventDefault(); });
  document.addEventListener('selectstart', function(e) {
    if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
      e.preventDefault();
    }
  });
  document.addEventListener('keydown', function(e) {
    if (e.key === 'F12') e.preventDefault();
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && ['I','J','C'].indexOf(e.key.toUpperCase()) !== -1) {
      e.preventDefault();
    }
    if ((e.ctrlKey || e.metaKey) && ['U','S','P'].indexOf(e.key.toUpperCase()) !== -1) {
      e.preventDefault();
    }
  });
  document.body.classList.add('no-select');
}

document.addEventListener('DOMContentLoaded', function() {
    
    
    
    document.addEventListener('click', function(e) {
    const el = e.target.closest('button, .section-btn, .chip, .compare-tab, .order-card, .nav-btn, .icon-btn, .quick-btn, .action-btn');
    if (el) playClick();
  }, true);

  document.addEventListener('touchstart', function() {
    if (clickAudio.paused) clickAudio.load();
  }, { once: true });
    
  setupTheme();
  setupSoundBtn();
  setupCompareTabs();
  setupOrderSections();
  setupPanelActions();
  setupAppBugActions();
  setupBottomNav();
    fetchOrders();
  startPolling();
  blockInteractions();

  const refreshBtn = document.getElementById('refreshBtn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', function() {
      const btn = this;
      btn.classList.add('spinning');
      clearNewBadge();
      fetchOrders().finally(function() {
        setTimeout(function() { btn.classList.remove('spinning'); }, 500);
      });
    });
  }

  const darkModeBtn = document.getElementById('darkModeBtn');
  if (darkModeBtn) darkModeBtn.addEventListener('click', toggleTheme);

  const closeStatsBtn = document.getElementById('closeStatsBtn');
  if (closeStatsBtn) {
    closeStatsBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      document.getElementById('statsModal').classList.remove('show');
    });
  }

  const statsModal = document.getElementById('statsModal');
  if (statsModal) {
    statsModal.addEventListener('click', function(e) {
      if (e.target === this) this.classList.remove('show');
    });
  }

  const searchInput = document.getElementById('searchInput');
  const searchClear = document.getElementById('searchClear');
  if (searchInput) {
    searchInput.addEventListener('input', function() {
      if (searchClear) searchClear.classList.toggle('show', this.value.trim().length > 0);
      applyFilter();
    });
  }
  if (searchClear) {
    searchClear.addEventListener('click', function() {
      searchInput.value = '';
      searchClear.classList.remove('show');
      applyFilter();
      searchInput.focus();
    });
  }

  document.querySelectorAll('#filterChips .chip').forEach(function(chip) {
    chip.addEventListener('click', function() {
      document.querySelectorAll('#filterChips .chip').forEach(function(c) { c.classList.remove('active'); });
      chip.classList.add('active');
      currentFilter = chip.dataset.filter;
      applyFilter();
    });
  });

  const sortSelect = document.getElementById('sortSelect');
  if (sortSelect) sortSelect.addEventListener('change', applyFilter);

  const dateFrom = document.getElementById('dateFrom');
  const dateTo = document.getElementById('dateTo');
  const dateClear = document.getElementById('dateClear');
  if (dateFrom) {
    dateFrom.addEventListener('change', function() {
      if (dateClear) dateClear.classList.toggle('show', !!(dateFrom.value || dateTo.value));
      applyFilter();
    });
  }
  if (dateTo) {
    dateTo.addEventListener('change', function() {
      if (dateClear) dateClear.classList.toggle('show', !!(dateFrom.value || dateTo.value));
      applyFilter();
    });
  }
  if (dateClear) {
    dateClear.addEventListener('click', function() {
      dateFrom.value = '';
      dateTo.value = '';
      dateClear.classList.remove('show');
      applyFilter();
    });
  }

  const selectAllCheckbox = document.getElementById('selectAllCheckbox');
  if (selectAllCheckbox) {
    selectAllCheckbox.addEventListener('change', function() {
      const isChecked = this.checked;
      const currentPageOrders = filteredOrders.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
      currentPageOrders.forEach(function(o) {
        if (isChecked) selectedOrderIds.add(o.id);
        else selectedOrderIds.delete(o.id);
      });
      renderList();
    });
  }

  const bulkDeleteBtn = document.getElementById('bulkDeleteBtn');
  if (bulkDeleteBtn) bulkDeleteBtn.addEventListener('click', bulkDelete);

  const bulkCompleteBtn = document.getElementById('bulkCompleteBtn');
  if (bulkCompleteBtn) bulkCompleteBtn.addEventListener('click', bulkComplete);

  const bulkClearBtn = document.getElementById('bulkClearBtn');
  if (bulkClearBtn) {
    bulkClearBtn.addEventListener('click', function() {
      selectedOrderIds.clear();
      renderList();
    });
  }

  const closeModalBtn = document.getElementById('closeModalBtn');
  if (closeModalBtn) {
    closeModalBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      closeModal();
    });
  }

  const detailModal = document.getElementById('detailModal');
  if (detailModal) {
    detailModal.addEventListener('click', function(e) {
      if (e.target.id === 'detailModal') closeModal();
    });
  }

  const prevBtn = document.getElementById('prevBtn');
  if (prevBtn) {
    prevBtn.addEventListener('click', function() {
      if (currentPage > 1) {
        currentPage--;
        renderList();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }

  const nextBtn = document.getElementById('nextBtn');
  if (nextBtn) {
    nextBtn.addEventListener('click', function() {
      const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);
      if (currentPage < totalPages) {
        currentPage++;
        renderList();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      closeModal();
      const statsModal = document.getElementById('statsModal');
      if (statsModal && statsModal.classList.contains('show')) statsModal.classList.remove('show');
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      if (searchInput) searchInput.focus();
    }
    if (e.key === '/' && document.activeElement !== searchInput && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
      e.preventDefault();
      if (searchInput) searchInput.focus();
    }
  });
});
