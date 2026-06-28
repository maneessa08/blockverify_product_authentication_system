/* ═══════════════════════════════════════════
   BlockVerify — app.js
   Client-side logic & Fabric SDK integration
══════════════════════════════════════════════ */

const API = '';  // same origin: http://localhost:3000
let currentRole = null;
let activityChart = null;
let statusChart = null;

// ═══ ROLE SELECTION ═════════════════════════
function selectRole(role) {
  currentRole = role;
  document.getElementById('roleScreen').classList.add('hidden');
  document.getElementById('mainApp').classList.remove('hidden');

  document.body.className = `role-${role}`;
  document.getElementById('roleLabel').textContent = role.toUpperCase();

  // Show correct nav
  document.getElementById('mfgNav').classList.add('hidden');
  document.getElementById('retailerNav').classList.add('hidden');
  document.getElementById('customerNav').classList.add('hidden');
  if (role === 'manufacturer') document.getElementById('mfgNav').classList.remove('hidden');
  else if (role === 'retailer') document.getElementById('retailerNav').classList.remove('hidden');
  else document.getElementById('customerNav').classList.remove('hidden');

  showPage('dashboard');
  loadDashboard();
  startClock();
}

function switchRole() {
  document.getElementById('mainApp').classList.add('hidden');
  document.getElementById('roleScreen').classList.remove('hidden');
  document.body.className = '';
  currentRole = null;
}

// ═══ NAVIGATION ═════════════════════════════
function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const page = document.getElementById(`page-${name}`);
  if (page) page.classList.add('active');

  document.querySelectorAll(`[data-page="${name}"]`).forEach(n => n.classList.add('active'));

  // Auto-load on nav
  if (name === 'dashboard') loadDashboard();
  if (name === 'allProducts') loadAllProducts();
  if (name === 'txHistory') loadTxHistory();
  if (name === 'ledgerExplorer') loadLedgerRaw();
}

// ═══ CLOCK ══════════════════════════════════
function startClock() {
  function tick() {
    const now = new Date();
    const el = document.getElementById('topBarTime');
    if (el) el.textContent = now.toLocaleTimeString('en-MY', { hour12: false }) + ' PM';
  }
  tick();
  setInterval(tick, 1000);
}

// ═══ DASHBOARD ══════════════════════════════
async function loadDashboard() {
  try {
    const [prodRes, txRes] = await Promise.all([
      fetch(`${API}/products`),
      fetch(`${API}/transactions/all`)
    ]);
    const prodData = await prodRes.json();
    const txData = await txRes.json();

    const products = prodData.products || [];
    const txLog = Array.isArray(txData) ? txData : [];

    // Stats
    const registered = products.filter(p => p.status === 'REGISTERED').length;
    const transferred = products.filter(p => p.status === 'TRANSFERRED').length;

    document.getElementById('statTotal').textContent = products.length;
    document.getElementById('statRegistered').textContent = registered;
    document.getElementById('statTransferred').textContent = transferred;
    document.getElementById('statTx').textContent = txLog.length;

    // Activity chart
    const fnCount = {};
    txLog.forEach(t => { fnCount[t.function] = (fnCount[t.function] || 0) + 1; });
    renderActivityChart(Object.keys(fnCount), Object.values(fnCount));

    // Status doughnut
    const statusCount = {};
    products.forEach(p => { statusCount[p.status] = (statusCount[p.status] || 0) + 1; });
    renderStatusChart(Object.keys(statusCount), Object.values(statusCount));

    // Recent transactions
    const recent = txLog.slice(-5).reverse();
    const recentEl = document.getElementById('recentTxList');
    if (recent.length === 0) {
      recentEl.innerHTML = '<div class="recent-tx-item"><span style="color:var(--text-dim)">No transactions yet</span></div>';
    } else {
      recentEl.innerHTML = recent.map(t => `
        <div class="recent-tx-item">
          <span class="tx-fn">${t.function}()</span>
          <span class="block-badge">#${t.blockNumber}</span>
          <span class="badge badge-${t.status === 'SUCCESS' ? 'success' : 'failed'}">${t.status}</span>
          <span class="tx-time">${new Date(t.timestamp).toLocaleTimeString()}</span>
        </div>
      `).join('');
    }
  } catch (e) {
    console.error('Dashboard load error:', e);
  }
}

function renderActivityChart(labels, data) {
  const ctx = document.getElementById('activityChart').getContext('2d');
  if (activityChart) activityChart.destroy();
  activityChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels.length ? labels : ['No data'],
      datasets: [{
        data: data.length ? data : [0],
        backgroundColor: ['#6366f1','#22c55e','#f97316','#ec4899','#f59e0b','#3b82f6'],
        borderRadius: 6,
        borderSkipped: false
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: '#8892a4', font: { size: 10 } }, grid: { color: '#2d3148' } },
        y: { ticks: { color: '#8892a4', font: { size: 10 } }, grid: { color: '#2d3148' } }
      }
    }
  });
}

function renderStatusChart(labels, data) {
  const ctx = document.getElementById('statusChart').getContext('2d');
  if (statusChart) statusChart.destroy();
  if (!labels.length) {
    statusChart = new Chart(ctx, {
      type: 'doughnut',
      data: { labels: ['No data'], datasets: [{ data: [1], backgroundColor: ['#2d3148'] }] },
      options: { responsive: true, plugins: { legend: { labels: { color: '#8892a4', font: { size: 11 } } } } }
    });
    return;
  }
  const colors = { REGISTERED: '#6366f1', TRANSFERRED: '#f97316', SOLD: '#22c55e', RECALLED: '#ef4444', COUNTERFEIT: '#fca5a5' };
  statusChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data, backgroundColor: labels.map(l => colors[l] || '#8892a4'), borderWidth: 2, borderColor: '#1a1d27' }]
    },
    options: { responsive: true, plugins: { legend: { labels: { color: '#8892a4', font: { size: 11 } } } } }
  });
}

// ═══ REGISTER PRODUCT ═══════════════════════
async function registerProduct() {
  const productID = document.getElementById('regProductID').value.trim();
  const productName = document.getElementById('regProductName').value.trim();
  const manufacturer = document.getElementById('regManufacturer').value.trim();
  const category = document.getElementById('regCategory').value.trim();
  const manufactureDate = document.getElementById('regDate').value;

  if (!productID || !productName || !manufacturer || !manufactureDate) {
    return showResult('reg', 'error', { error: 'Please fill in all required fields (Product ID, Name, Manufacturer, Date)' });
  }

  setStatus('regStatus', 'pending', 'PENDING');
  document.getElementById('regResult').textContent = '// Submitting transaction...\n// Function: RegisterProduct()\n// Channel: mychannel | Org1MSP';

  try {
    const res = await fetch(`${API}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productID, productName, manufacturer, manufactureDate, category })
    });
    const data = await res.json();
    showResult('reg', res.ok ? 'success' : 'error', data);
    if (res.ok) loadDashboard();
  } catch (e) {
    showResult('reg', 'error', { error: 'Server connection failed. Is the backend running?' });
  }
}

// ═══ VERIFY PRODUCT ══════════════════════════
async function verifyProduct() {
  const productID = document.getElementById('verifyID').value.trim();
  if (!productID) return alert('Please enter a Product ID');

  setStatus('verifyStatus', 'pending', 'PENDING');
  document.getElementById('verifyResult').textContent = '// Querying ledger...\n// VerifyProduct()\n// Reading world state...';
  document.getElementById('verifyBanner').className = 'verify-banner hidden';

  try {
    const res = await fetch(`${API}/verify/${encodeURIComponent(productID)}`);
    const data = await res.json();
    showResult('verify', res.ok ? 'success' : 'error', data);

    const banner = document.getElementById('verifyBanner');
    banner.classList.remove('hidden');

    if (data.authentic) {
      banner.className = 'verify-banner banner-authentic';
      banner.innerHTML = `✅ AUTHENTIC PRODUCT
        <div class="banner-details">
          <strong>Product:</strong> ${data.product.productName} &nbsp;|&nbsp;
          <strong>Manufacturer:</strong> ${data.product.manufacturer} &nbsp;|&nbsp;
          <strong>Current Owner:</strong> ${data.product.owner}<br/>
          <strong>Status:</strong> ${data.product.status} &nbsp;|&nbsp;
          <strong>Date:</strong> ${data.product.manufactureDate} &nbsp;|&nbsp;
          <strong>Block #:</strong> ${data.blockNumber}
        </div>`;
    } else if (data.warning) {
      banner.className = 'verify-banner banner-warning';
      banner.innerHTML = `⚠️ WARNING — ${data.status}
        <div class="banner-details">
          <strong>Reason:</strong> ${data.recallReason || 'N/A'}<br/>
          This product has been flagged. Do not purchase.
        </div>`;
    } else {
      banner.className = 'verify-banner banner-notfound';
      banner.innerHTML = `❌ NOT FOUND — POSSIBLE FAKE
        <div class="banner-details">
          Product ID <strong>${productID}</strong> is not registered on the blockchain ledger.<br/>
          This product may be counterfeit. Do not purchase.
        </div>`;
    }
  } catch (e) {
    showResult('verify', 'error', { error: 'Server connection failed.' });
  }
}

// ═══ TRANSFER OWNERSHIP ═════════════════════
async function transferOwnership() {
  const productID = document.getElementById('txProductID').value.trim();
  const newOwner = document.getElementById('txNewOwner').value.trim();
  const transferredBy = document.getElementById('txTransferredBy').value.trim();

  if (!productID || !newOwner) return alert('Product ID and New Owner are required');

  setStatus('txStatus', 'pending', 'PENDING');
  document.getElementById('txResult').textContent = '// Submitting transfer...\n// TransferOwnership()\n// Updating owner in world state...';

  try {
    const res = await fetch(`${API}/transfer/${encodeURIComponent(productID)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newOwner, transferredBy })
    });
    const data = await res.json();
    showResult('tx', res.ok ? 'success' : 'error', data);
    if (res.ok) loadDashboard();
  } catch (e) {
    showResult('tx', 'error', { error: 'Server connection failed.' });
  }
}

// ═══ RECALL PRODUCT ══════════════════════════
async function recallProduct() {
  const productID = document.getElementById('recallID').value.trim();
  const reason = document.getElementById('recallReason').value.trim();
  const status = document.getElementById('recallType').value;

  if (!productID || !reason) return alert('Product ID and Recall Reason are required');

  setStatus('recallStatus', 'pending', 'PENDING');
  document.getElementById('recallResult').textContent = '// Submitting recall...\n// RecallProduct()\n// Flagging product on ledger...';

  try {
    const res = await fetch(`${API}/recall/${encodeURIComponent(productID)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason, status })
    });
    const data = await res.json();
    showResult('recall', res.ok ? 'success' : 'error', data);
    if (res.ok) loadDashboard();
  } catch (e) {
    showResult('recall', 'error', { error: 'Server connection failed.' });
  }
}

// ═══ ALL PRODUCTS ════════════════════════════
async function loadAllProducts() {
  try {
    const res = await fetch(`${API}/products`);
    const data = await res.json();
    const products = data.products || [];
    const tbody = document.getElementById('productsBody');

    if (!products.length) {
      tbody.innerHTML = '<tr><td colspan="8" class="empty-row">No products yet</td></tr>';
      return;
    }

    tbody.innerHTML = products.map(p => `
      <tr>
        <td><strong>${p.productID}</strong></td>
        <td>${p.productName}</td>
        <td>${p.category || '—'}</td>
        <td>${p.manufacturer}</td>
        <td>${p.owner}</td>
        <td>${p.manufactureDate}</td>
        <td><span class="badge badge-${(p.status || '').toLowerCase()}">${p.status}</span></td>
        <td style="font-size:0.65rem;color:var(--text-dim)">${(p.txId || '').substring(0, 14)}...</td>
      </tr>
    `).join('');
  } catch (e) {
    document.getElementById('productsBody').innerHTML = '<tr><td colspan="8" class="empty-row">Error loading products</td></tr>';
  }
}

// ═══ TRANSACTION HISTORY ════════════════════
async function loadTxHistory() {
  try {
    const res = await fetch(`${API}/transactions/all`);
    const txLog = await res.json();
    const tbody = document.getElementById('txBody');

    if (!txLog.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-row">No transactions yet</td></tr>';
      return;
    }

    tbody.innerHTML = [...txLog].reverse().map(t => `
      <tr>
        <td><span class="block-badge">#${t.blockNumber}</span></td>
        <td style="font-size:0.65rem;color:var(--text-dim)">${(t.txId || '').substring(0, 16)}...</td>
        <td class="tx-fn">${t.function}()</td>
        <td>${t.channel || 'mychannel'}</td>
        <td><span class="badge badge-${(t.status || '').toLowerCase()}">${t.status}</span></td>
        <td style="color:var(--text-muted)">${new Date(t.timestamp).toLocaleString()}</td>
      </tr>
    `).join('');
  } catch (e) {
    document.getElementById('txBody').innerHTML = '<tr><td colspan="6" class="empty-row">Error loading transactions</td></tr>';
  }
}

// ═══ LEDGER EXPLORER ════════════════════════
async function loadLedgerRaw() {
  try {
    const [ledgerRes, txRes] = await Promise.all([
      fetch(`${API}/ledger/raw`),
      fetch(`${API}/transactions/all`)
    ]);
    const ledger = await ledgerRes.json();
    const txLog = await txRes.json();

    document.getElementById('ledgerRaw').textContent = JSON.stringify(ledger, null, 2);
    document.getElementById('txRaw').textContent = JSON.stringify(txLog, null, 2);
  } catch (e) {
    document.getElementById('ledgerRaw').textContent = '// Error loading ledger data\n// Is the backend server running?';
    document.getElementById('txRaw').textContent = '// Error loading transaction log';
  }
}

// ═══ CSV EXPORT ═════════════════════════════
async function exportCSV() {
  try {
    const res = await fetch(`${API}/products`);
    const data = await res.json();
    const products = data.products || [];

    if (!products.length) return alert('No products to export');

    const headers = ['Product ID', 'Product Name', 'Category', 'Manufacturer', 'Owner', 'Date', 'Status', 'Transaction ID', 'Registered At'];
    const rows = products.map(p => [
      p.productID, p.productName, p.category, p.manufacturer,
      p.owner, p.manufactureDate, p.status, p.txId, p.registeredAt
    ].map(v => `"${(v || '').toString().replace(/"/g, '""')}"`).join(','));

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `blockverify-ledger-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (e) {
    alert('Export failed: ' + e.message);
  }
}

// ═══ HELPERS ════════════════════════════════
function showResult(prefix, type, data) {
  const el = document.getElementById(`${prefix}Result`);
  const statusEl = document.getElementById(`${prefix}Status`);
  if (el) el.textContent = JSON.stringify(data, null, 2);
  setStatus(statusEl ? `${prefix}Status` : null, type, type === 'success' ? 'SUCCESS' : 'ERROR');
}

function setStatus(id, type, label) {
  if (!id) return;
  const el = document.getElementById(id);
  if (!el) return;
  el.className = `status-pill ${type}`;
  el.textContent = label;
}
