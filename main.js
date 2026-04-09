/* ============================================================
   BAYUT STUDIOS — PRICE CALCULATOR
   Main Application Script
   ============================================================ */

// ── Data ─────────────────────────────────────────────────────
// UPDATED: New Sheet ID provided by user
const SHEET_ID = '12iyAhjoam-QzKkk1f8w7D6XeMjprB5rJUO95RL-EDKs';
const DATA_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json`;

let db = [];
let cart = [];
let activeCur = 'PKR';

// ── Session helpers ───────────────────────────────────────────
function getSession() {
    try {
        const raw = sessionStorage.getItem('bsAuth');
        if (!raw) return null;
        const data = JSON.parse(raw);
        if (SESSION_TIMEOUT_MINUTES > 0) {
            const age = (Date.now() - data.loggedInAt) / 60000;
            if (age > SESSION_TIMEOUT_MINUTES) {
                sessionStorage.removeItem('bsAuth');
                return null;
            }
        }
        return data;
    } catch { return null; }
}

function logout() {
    sessionStorage.removeItem('bsAuth');
    window.location.replace('login.html');
}

// ── Theme ─────────────────────────────────────────────────────
const savedTheme = localStorage.getItem('theme') || 'dark-mode';
document.body.className = savedTheme;

function toggleTheme() {
    const body = document.body;
    const newTheme = body.classList.contains('dark-mode') ? 'light-mode' : 'dark-mode';
    body.className = newTheme;
    document.getElementById('themeBtn').innerText =
        newTheme === 'dark-mode' ? 'Light Mode' : 'Dark Mode';
    localStorage.setItem('theme', newTheme);
}

// ── Starfield ─────────────────────────────────────────────────
(function buildStars() {
    const field = document.getElementById('starField');
    for (let i = 0; i < 180; i++) {
        const s = document.createElement('div');
        s.className = 'star';
        const size = (Math.random() * 1.2 + 0.3) + 'px';
        s.style.width = size;
        s.style.height = size;
        s.style.top = Math.random() * 100 + '%';
        s.style.left = Math.random() * 100 + '%';
        s.style.setProperty('--duration', (Math.random() * 4 + 2) + 's');
        field.appendChild(s);
    }
})();

// ── Show logged-in user in header ─────────────────────────────
(function showUser() {
    const sess = getSession();
    const badge = document.getElementById('userBadge');
    if (sess && badge) {
        badge.textContent = '👤 ' + sess.displayName + ' · ' + sess.role;
    }
})();

// ── Formatting helpers ────────────────────────────────────────
function fCom(val) {
    return Math.round(val).toLocaleString('en-US');
}

function parseCell(cell) {
    if (!cell) return 0;
    const val = cell.f ? cell.f : String(cell.v);
    return parseFloat(val.replace(/[^0-9.]/g, '')) || 0;
}

function cellStr(c) {
    if (!c) return 'On Request';
    const o = c.f ? c.f : (c.v !== undefined ? String(c.v) : 'Standard');
    return (o === 'null' || o === '') ? 'Standard' : o;
}

// ── Data fetch from Google Sheets ────────────────────────────
fetch(DATA_URL)
    .then(r => r.text())
    .then(t => {
        const data = JSON.parse(t.substr(47).slice(0, -2));
        db = data.table.rows
            .map(r => {
                const c = r.c;
                return c[0] && c[1] ? {
                    cat: c[0].v,
                    name: c[1].v,
                    bQty: parseCell(c[2]) || 1,
                    pkr: parseCell(c[4]),
                    usd: parseCell(c[5]),
                    sar: parseCell(c[6]),
                    aed: parseCell(c[7]),
                    time: cellStr(c[13]),
                    details: cellStr(c[14])
                } : null;
            })
            .filter(Boolean);

        const cats = [...new Set(db.map(i => i.cat))];
        document.getElementById('catSelect').innerHTML =
            '<option value="">Select Category</option>' +
            cats.map(c => `<option value="${c}">${c}</option>`).join('');
        document.getElementById('status').innerText = 'Live: Synchronized';
    })
    .catch(() => {
        document.getElementById('status').innerText = 'Offline — could not sync';
    });

// ── Product / Cart logic ──────────────────────────────────────
function updateProducts() {
    const cat = document.getElementById('catSelect').value;
    document.getElementById('prodSelect').innerHTML =
        db.filter(i => i.cat === cat)
            .map(i => `<option value="${i.name}">${i.name}</option>`)
            .join('');
}

function setCurrency(code) {
    activeCur = code;
    document.querySelectorAll('.cur-pill').forEach(b => b.classList.remove('active'));
    document.getElementById('btn-' + code).classList.add('active');
    render();
}

function addToQuote() {
    const name = document.getElementById('prodSelect').value;
    const qty = parseInt(document.getElementById('unitInput').value) || 1;
    const item = db.find(i => i.name === name);
    if (item) { cart.push({ ...item, qty }); render(); }
}

function updateQty(idx, val) {
    cart[idx].qty = parseInt(val) || 1;
    render();
}

// Helper: price of a single cart item in the given currency
function iP(item, cur) {
    return (item[cur.toLowerCase()] / item.bQty) * item.qty;
}

// ── Render cart ───────────────────────────────────────────────
function render() {
    const list = document.getElementById('cartList');
    const valBox = document.getElementById('valuationBox');
    
    // UPDATED: Logic to enforce a 15% discount cap
    let discInput = parseFloat(document.getElementById('globalDiscountInput').value) || 0;
    if (discInput > 15) {
        discInput = 15;
        document.getElementById('globalDiscountInput').value = 15;
    }

    list.innerHTML = '';
    let sums = { pkr: 0, sar: 0, aed: 0, usd: 0 };

    valBox.style.display = cart.length > 0 ? 'block' : 'none';

    cart.forEach((item, idx) => {
        sums.pkr += (item.pkr / item.bQty) * item.qty;
        sums.sar += (item.sar / item.bQty) * item.qty;
        sums.aed += (item.aed / item.bQty) * item.qty;
        sums.usd += (item.usd / item.bQty) * item.qty;

        list.innerHTML += `
            <div class="quote-item">
                <div>
                    <b>${item.name}</b><br>
                    <small>Qty: <input type="number" class="qty-edit" value="${item.qty}"
                        min="1" onchange="updateQty(${idx}, this.value)"></small>
                </div>
                <div style="display:flex; align-items:center; gap:15px;">
                    <span style="font-weight:900;">${activeCur} ${fCom(iP(item, activeCur))}</span>
                    <button class="btn-remove" onclick="cart.splice(${idx},1);render()">×</button>
                </div>
            </div>`;
    });

    const discMulti = 1 - (discInput / 100);
    const rawVal = sums[activeCur.toLowerCase()];
    const displayTotal = fCom(rawVal * discMulti);

    document.getElementById('mainTotal').innerText = `${activeCur} ${displayTotal}`;
    document.getElementById('subTotals').innerText =
        `SAR ${fCom(sums.sar * discMulti)} | AED ${fCom(sums.aed * discMulti)} | USD ${fCom(sums.usd * discMulti)}`;
    document.getElementById('discountSummary').innerText =
        discInput > 0 ? `Reduced by ${discInput}% discount` : '';
}

// ── Product registry popup ────────────────────────────────────
window.receiveProductSelection = function (productName) {
    const item = db.find(i => i.name === productName);
    if (item) { cart.push({ ...item, qty: 1 }); render(); }
};

function openProductList() {
    const listWindow = window.open('', '_blank');
    const isDark = document.body.classList.contains('dark-mode');
    const cur = activeCur;
    const cats = [...new Set(db.map(i => i.cat))];

    listWindow.document.write(`
        <html>
        <head>
            <title>Registry | Bayut Studios</title>
            <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&display=swap" rel="stylesheet">
            <style>
                :root {
                    --primary: ${isDark ? '#37b36f' : '#0d9488'};
                    --bg:      ${isDark ? '#050505' : '#f8fafc'};
                    --text:    ${isDark ? '#ffffff' : '#0f172a'};
                    --row-bg:  ${isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)'};
                }
                body { font-family: 'Inter', sans-serif; padding: 40px; background: var(--bg); color: var(--text); }
                h1 { color: var(--primary); font-weight: 900; margin: 0; text-transform: uppercase; }
                .controls { display: flex; gap: 10px; margin: 30px 0; background: var(--row-bg); padding: 15px; border-radius: 15px; }
                .controls input, .controls select { flex: 1; padding: 10px; background: ${isDark ? '#111' : '#fff'}; border: 1px solid var(--primary); color: var(--text); border-radius: 8px; font-family: inherit; }
                table { width: 100%; border-collapse: separate; border-spacing: 0 10px; }
                th { text-align: left; padding: 15px; font-size: 10px; font-weight: 800; text-transform: uppercase; color: var(--primary); border-bottom: 2px solid var(--primary); }
                td { padding: 20px 15px; background: var(--row-bg); font-size: 13px; vertical-align: middle; }
                .btn-cart { background: var(--primary); color: ${isDark ? '#000' : '#fff'}; border: none; width: 45px; height: 45px; border-radius: 10px; cursor: pointer; font-size: 16px; font-weight: bold; display: flex; align-items: center; justify-content: center; transition: 0.2s; }
                .btn-cart:hover { transform: scale(1.1); opacity: 0.9; }
            </style>
        </head>
        <body>
            <h1>Service Registry</h1>
            <div class="controls">
                <select id="catFilter" onchange="applyFilters()">
                    <option value="">All Categories</option>
                    ${cats.map(c => `<option value="${c}">${c}</option>`).join('')}
                </select>
                <input type="text" id="nameSearch" placeholder="Search product..." oninput="applyFilters()">
            </div>
            <table>
                <thead>
                    <tr>
                        <th width="15%">Category</th>
                        <th width="20%">Product</th>
                        <th width="12%">Price</th>
                        <th width="10%">Lead Time</th>
                        <th width="33%">Details</th>
                        <th width="10%">Add</th>
                    </tr>
                </thead>
                <tbody id="registryBody"></tbody>
            </table>
            <script>
                const data = ${JSON.stringify(db)};
                const cur  = "${cur}";
                function renderTable(items) {
                    document.getElementById('registryBody').innerHTML = items.map(i => {
                        const v = i[cur.toLowerCase()];
                        const d = Math.round(v).toLocaleString('en-US');
                        return \`<tr>
                            <td><span style="font-weight:800;color:var(--primary)">\${i.cat}</span></td>
                            <td style="font-weight:700;">\${i.name}</td>
                            <td style="font-weight:800;color:var(--primary)">\${cur} \${d}</td>
                            <td style="opacity:0.7">\${i.time}</td>
                            <td style="opacity:0.6;font-size:12px;">\${i.details}</td>
                            <td><button class="btn-cart" onclick="selectProduct('\${i.name}')" title="Add to Scope">+ 🛒</button></td>
                        </tr>\`;
                    }).join('');
                }
                function selectProduct(n) {
                    if (window.opener) {
                        window.opener.receiveProductSelection(n);
                        const btn = event.currentTarget;
                        btn.innerHTML = "✓";
                        btn.style.background = "#fff";
                        btn.style.color = "#000";
                        setTimeout(() => {
                            btn.innerHTML = "+ 🛒";
                            btn.style.background = "var(--primary)";
                            btn.style.color = "${isDark ? '#000' : '#fff'}";
                        }, 800);
                    }
                }
                function applyFilters() {
                    const c = document.getElementById('catFilter').value;
                    const s = document.getElementById('nameSearch').value.toLowerCase();
                    renderTable(data.filter(i => (c === "" || i.cat === c) && i.name.toLowerCase().includes(s)));
                }
                renderTable(data);
            <\/script>
        </body>
        </html>
    `);
    listWindow.document.close();
}

// ── PDF / Invoice generator ───────────────────────────────────
function generateInvoice() {
    if (cart.length === 0) return alert('Please add items first!');

    const clientName = document.getElementById('clientNameInput').value || '<Client Representative>';
    const clientEmail = document.getElementById('clientEmailInput').value || '<Email>';
    const clientAddress = document.getElementById('clientAddressInput').value || '<Address>';
    
    // Logic to enforce a 15% discount cap on the Invoice PDF
    let discountPct = parseFloat(document.getElementById('globalDiscountInput').value) || 0;
    if (discountPct > 15) discountPct = 15;

    const printWindow = window.open('', '_blank');

    let sums = { pkr: 0, aed: 0 };
    const rows = cart.map(item => {
        const p = (item.pkr / item.bQty) * item.qty;
        const a = (item.aed / item.bQty) * item.qty;
        sums.pkr += p;
        sums.aed += a;
        return `<tr>
            <td>${item.name}</td>
            <td style="text-align:center">${item.qty}</td>
            <td>PKR ${fCom(p)}</td>
            <td style="font-weight:bold">dh ${fCom(a)}</td>
        </tr>`;
    }).join('');

    // Apply discount to both totals
    const dPKR = sums.pkr * (1 - discountPct / 100);
    const dAED = sums.aed * (1 - discountPct / 100);

    printWindow.document.write(`
        <html>
        <head>
            <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&display=swap" rel="stylesheet">
            <style>
                body            { font-family: 'Inter', sans-serif; padding: 40mm 20mm; color: #1a1a1a; -webkit-print-color-adjust: exact; }
                .header-logo   { display: flex; align-items: center; justify-content: center; gap: 8px; font-weight: 800; font-size: 28px; color: #37b36f; margin-bottom: 20px; }
                .title-banner  { background: #37b36f; color: white; text-align: center; padding: 12px; font-size: 18px; font-weight: 800; text-transform: uppercase; letter-spacing: 2px; margin-bottom: 30px; }
                .info-grid     { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-bottom: 40px; font-size: 11px; }
                table          { width: 100%; border-collapse: collapse; margin-top: 10px; }
                th             { background: #37b36f; color: white; font-size: 10px; text-transform: uppercase; padding: 12px 8px; text-align: left; }
                td             { padding: 12px 8px; border-bottom: 1px solid #eee; font-size: 11px; }
                .due-box       { background: #37b36f; color: white; padding: 15px 20px; margin-top: 10px; display: flex; flex-direction: column; gap: 5px; font-weight: 800; font-size: 16px; }
                .due-row       { display: flex; justify-content: space-between; }
            </style>
        </head>
        <body>
            <div class="header-logo">
                <img src="Blogo.png" style="height:40px"> Bayut Studios
            </div>
            <div class="title-banner">Project Proposal</div>
            <div class="info-grid">
                <div>
                    <strong>Billed From:</strong><br>
                    Pakistan Office<br>
                    Mega Tower, 63-B Main Boulevard Gulberg, Lahore<br>
                    +92 300 8435341
                </div>
                <div style="text-align:right">
                    <strong>Billed To:</strong><br>
                    ${clientName}<br>${clientEmail}<br>${clientAddress}
                </div>
            </div>
            <table>
                <thead>
                    <tr>
                        <th>Category</th>
                        <th style="text-align:center">Units</th>
                        <th>Price (PKR)</th>
                        <th>Price (AED)</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
            <div style="text-align:right; margin-top:20px; font-size:12px">DISCOUNT: ${discountPct}%</div>
            <div class="due-box">
                <div class="due-row">
                    <span>Total Project Value (PKR)</span>
                    <span>Rs ${fCom(dPKR)}</span>
                </div>
                <div class="due-row" style="font-size: 0.8em; opacity: 0.9;">
                    <span>Total Project Value (AED)</span>
                    <span>dh ${fCom(dAED)}</span>
                </div>
            </div>
        </body>
        </html>
    `);
    printWindow.document.close();
    setTimeout(() => printWindow.print(), 500);
}