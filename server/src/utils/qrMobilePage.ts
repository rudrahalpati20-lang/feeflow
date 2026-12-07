import { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { computeStudentPaymentPolicy } from './feeScheduleRules.js';

function escHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Renders a self-contained (~7 KB) mobile-first QR payment page with zero external JS/CSS bundles
 * so phone browsers load instantly even over slow mobile data or tunnel links.
 */
export async function renderQrMobilePayPage(req: Request, res: Response): Promise<void> {
  try {
    const token = String(req.params.token || '').trim().toUpperCase();
    const session = await prisma.qrPaySession.findUnique({ where: { token } });

    if (!session) {
      res.status(404).setHeader('Content-Type', 'text/html; charset=utf-8').send(`<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>QR Session Not Found</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;background:#1e1b4b;color:#0f172a;margin:0;padding:24px;min-height:100vh;display:flex;align-items:center;justify-content:center}
.card{background:#fff;border-radius:24px;padding:28px;max-width:400px;width:100%;text-align:center}</style></head>
<body><div class="card"><h2>QR Session Unavailable</h2><p style="color:#64748b;font-size:13px">This QR code is invalid. Please refresh your computer screen and generate a new QR code.</p></div></body></html>`);
      return;
    }

    const student = await prisma.student.findUnique({
      where: { id: session.studentId },
      include: {
        course: true,
        installments: { orderBy: [{ semesterNumber: 'asc' }, { installmentNumber: 'asc' }] },
        payments: { where: { status: 'SUCCESS' }, select: { amount: true } },
      },
    });

    if (!student) {
      res.status(404).send('Student not found.');
      return;
    }

    // Automatically mark session as SCANNED on load
    if (session.status === 'WAITING') {
      await prisma.qrPaySession.update({
        where: { token },
        data: { status: 'SCANNED', scannedAt: new Date() },
      });
    }

    const totalPaid = student.payments.reduce((s, p) => s + p.amount, 0);
    const balanceRemaining = Math.max(0, student.totalAgreedFee - totalPaid);
    const policy = computeStudentPaymentPolicy(student);
    const isExpired = session.status !== 'PAID' && new Date(session.expiresAt) < new Date();
    const instLocked = policy.isCurrentInstallmentLocked;
    const defaultPlan = instLocked ? 'ANNUAL_1_YEAR' : 'INSTALLMENT';
    const maxInstAmt = Math.max(0, Math.round(policy.unlockedInstallmentAmount || 0));
    const annualAmt = Math.max(0, Math.round(policy.annualOneYearAmount || balanceRemaining));
    const initialAmount =
      defaultPlan === 'ANNUAL_1_YEAR'
        ? annualAmt
        : Math.max(1, Math.min(Math.round(session.suggestedAmount || maxInstAmt), maxInstAmt));

    const studentName = `${student.firstName} ${student.lastName}`.trim();
    const initialReceipt = session.receiptId
      ? await prisma.receipt.findUnique({ where: { id: session.receiptId } })
      : null;

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate" />
<title>CampusPay QR Demo Pay</title>
<style>
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#FAF6EF;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;color:#181512}
.card{width:100%;max-width:420px;background:#FFFDF9;border:1px solid #EAE1D3;border-radius:24px;overflow:hidden;box-shadow:0 24px 50px rgba(24,21,18,.14)}
.banner{background:#FEF3C7;border-bottom:1px solid #FDE68A;color:#B45309;text-align:center;font-size:11px;font-weight:800;padding:10px 14px;text-transform:uppercase;letter-spacing:.4px}
.hdr{background:#121110;color:#fff;padding:18px 20px}
.hdr h1{margin:0;font-size:16px;font-weight:900}
.hdr p{margin:4px 0 0;font-size:12px;color:#d6cfc4}
.body{padding:20px}
.info{background:#FAF6EF;border:1px solid #EAE1D3;border-radius:16px;padding:14px;font-size:13px;margin-bottom:16px}
.row{display:flex;justify-content:space-between;align-items:center;gap:8px}
.roll{font-family:monospace;font-weight:800;color:#F97316;font-size:12px}
.lbl{font-size:12px;font-weight:700;color:#575049;display:block;margin-bottom:6px}
.inp{width:100%;padding:12px 16px;font-size:20px;font-weight:900;border:2px solid #D8CCBA;border-radius:9999px;background:#FAF6EF;color:#181512;outline:none}
.inp:focus{border-color:#F97316;background:#fff}
.chips{display:flex;gap:8px;margin-top:8px;margin-bottom:16px}
.chip{border:1px solid #EAE1D3;background:#F3ECE1;border-radius:9999px;padding:6px 12px;font-size:12px;font-weight:700;cursor:pointer;color:#181512}
.apps{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:18px}
.app{padding:10px;border:1px solid #EAE1D3;border-radius:9999px;background:#FFFDF9;font-size:12px;font-weight:700;cursor:pointer;color:#575049}
.app.active{background:#121110;color:#fff;border-color:#121110}
.btn{width:100%;padding:14px;border:none;border-radius:9999px;background:#F97316;color:#fff;font-size:14px;font-weight:900;cursor:pointer;box-shadow:0 10px 24px rgba(249,115,22,.3)}
.btn:disabled{opacity:.55;cursor:not-allowed}
.err{background:#fff1f2;border:1px solid #fecdd3;color:#be123c;padding:10px 12px;border-radius:12px;font-size:12px;font-weight:600;margin-bottom:12px;display:none}
.done{text-align:center;padding:10px 0}
.badge{display:inline-block;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:10px;font-weight:900;padding:5px 12px;border-radius:999px;text-transform:uppercase}
.rcpt{background:#f8fafc;border:1px solid #e2e8f0;border-radius:16px;padding:14px;font-size:12px;text-align:left;margin-top:14px}
.rcpt div{display:flex;justify-content:space-between;padding:4px 0}
</style>
</head>
<body>
<div class="card">
  <div class="banner">Academic Demo Mode • Zero Real Money Charged</div>
  <div class="hdr">
    <h1>CampusPay QR Mobile Pay</h1>
    <p>QR Scanned Successfully on Phone</p>
  </div>
  <div class="body">
    ${
      isExpired
        ? `<div class="done"><h3>QR Code Expired</h3><p style="font-size:13px;color:#64748b">Please refresh your computer screen and generate a new QR code.</p></div>`
        : session.status === 'PAID' && initialReceipt
        ? `<div class="done">
            <span class="badge">Simulated Payment Recorded</span>
            <h2 style="font-size:26px;margin:10px 0 4px">₹${Number(initialReceipt.amountPaid).toLocaleString('en-IN')}</h2>
            <p style="font-size:12px;color:#64748b;margin:0">No real money deducted • Desktop screen updated automatically</p>
            <div class="rcpt">
              <div><span style="color:#64748b">Student</span><strong>${escHtml(studentName)}</strong></div>
              <div><span style="color:#64748b">Receipt No</span><strong style="font-family:monospace;color:#4338ca">${escHtml(initialReceipt.receiptNumber)}</strong></div>
              <div><span style="color:#64748b">Remaining Balance</span><strong>₹${balanceRemaining.toLocaleString('en-IN')}</strong></div>
            </div>
          </div>`
        : `<form id="payForm">
            <div class="info">
              <div class="row">
                <strong>${escHtml(studentName)}</strong>
                <span class="roll">${escHtml(student.rollNumber)}</span>
              </div>
              <div style="color:#475569;font-size:12px;margin-top:4px">${escHtml(student.course.name)} (${escHtml(student.course.code)}) · Sem ${student.currentSemester}</div>
              <div style="margin-top:8px;font-size:12px">Remaining Fee Balance: <strong style="color:#e11d48">₹${balanceRemaining.toLocaleString('en-IN')}</strong></div>
            </div>

            <div id="errBox" class="err"></div>

            ${
              instLocked
                ? `<div style="background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;padding:10px 12px;border-radius:12px;font-size:11px;font-weight:700;margin-bottom:12px">
                    🔒 ${escHtml(policy.lockReason || 'Next installment is locked in 3-month cycle. Pay 1-Year Annual Fee instead.')}
                  </div>`
                : ''
            }

            <label class="lbl">Payment Plan</label>
            <div class="apps" style="margin-bottom:14px">
              <button type="button" id="planInstBtn" class="app ${defaultPlan === 'INSTALLMENT' ? 'active' : ''}" ${instLocked ? 'disabled style="opacity:.45;cursor:not-allowed"' : ''}>
                Current Installment<br><span style="font-size:10px;opacity:.85">${instLocked ? 'Locked (3-Mo Wait)' : 'Max ₹' + maxInstAmt.toLocaleString('en-IN')}</span>
              </button>
              <button type="button" id="planAnnualBtn" class="app ${defaultPlan === 'ANNUAL_1_YEAR' ? 'active' : ''}">
                1-Year Full Fee<br><span style="font-size:10px;opacity:.85">₹${annualAmt.toLocaleString('en-IN')} (2 Sems)</span>
              </button>
            </div>

            <label class="lbl" for="amtInput">Enter Fee Amount to Pay (Demo ₹) *</label>
            <input id="amtInput" class="inp" type="number" inputmode="numeric" min="1" max="${defaultPlan === 'ANNUAL_1_YEAR' ? annualAmt : Math.max(1, maxInstAmt)}" value="${initialAmount}" ${defaultPlan === 'ANNUAL_1_YEAR' ? 'readonly' : ''} placeholder="Enter amount on phone" required />
            <div id="chipsRow" class="chips" style="${defaultPlan === 'ANNUAL_1_YEAR' ? 'display:none' : ''}">
              <button type="button" class="chip" data-amt="${Math.min(5000, Math.max(1, maxInstAmt))}">₹5k</button>
              <button type="button" class="chip" data-amt="${Math.min(10000, Math.max(1, maxInstAmt))}">₹10k</button>
              <button type="button" class="chip" data-amt="${Math.max(1, maxInstAmt)}">Full Due</button>
            </div>

            <label class="lbl">Choose Simulated Wallet (No Real Money)</label>
            <div class="apps">
              <button type="button" class="app active" data-app="GPay Demo">GPay Demo</button>
              <button type="button" class="app" data-app="PhonePe Demo">PhonePe Demo</button>
              <button type="button" class="app" data-app="Paytm Demo">Paytm Demo</button>
              <button type="button" class="app" data-app="UPI Demo">UPI Demo</button>
            </div>

            <button id="payBtn" type="submit" class="btn">Pay ₹${initialAmount.toLocaleString('en-IN')} (Demo)</button>
          </form>
          <div id="doneBox" class="done" style="display:none"></div>`
    }
  </div>
</div>
<script>
(function(){
  var form = document.getElementById('payForm');
  if(!form) return;
  var token = ${JSON.stringify(token)};
  var amtInput = document.getElementById('amtInput');
  var payBtn = document.getElementById('payBtn');
  var errBox = document.getElementById('errBox');
  var doneBox = document.getElementById('doneBox');
  var chipsRow = document.getElementById('chipsRow');
  var planInstBtn = document.getElementById('planInstBtn');
  var planAnnualBtn = document.getElementById('planAnnualBtn');
  var selectedApp = 'GPay Demo';
  var selectedPlan = ${JSON.stringify(defaultPlan)};
  var maxInstAmt = ${maxInstAmt};
  var annualAmt = ${annualAmt};

  function updateBtn(){
    var v = Number(amtInput.value || 0);
    payBtn.textContent = 'Pay ₹' + v.toLocaleString('en-IN') + ' (Demo)';
  }
  amtInput.addEventListener('input', updateBtn);

  if (planInstBtn) {
    planInstBtn.addEventListener('click', function(){
      if (planInstBtn.disabled) return;
      selectedPlan = 'INSTALLMENT';
      planInstBtn.classList.add('active');
      if (planAnnualBtn) planAnnualBtn.classList.remove('active');
      amtInput.readOnly = false;
      amtInput.max = String(Math.max(1, maxInstAmt));
      amtInput.value = String(maxInstAmt);
      if (chipsRow) chipsRow.style.display = 'flex';
      updateBtn();
    });
  }

  if (planAnnualBtn) {
    planAnnualBtn.addEventListener('click', function(){
      selectedPlan = 'ANNUAL_1_YEAR';
      planAnnualBtn.classList.add('active');
      if (planInstBtn) planInstBtn.classList.remove('active');
      amtInput.readOnly = true;
      amtInput.max = String(annualAmt);
      amtInput.value = String(annualAmt);
      if (chipsRow) chipsRow.style.display = 'none';
      updateBtn();
    });
  }

  document.querySelectorAll('.chip').forEach(function(el){
    el.addEventListener('click', function(){
      amtInput.value = el.getAttribute('data-amt') || '';
      updateBtn();
    });
  });

  document.querySelectorAll('.app').forEach(function(el){
    el.addEventListener('click', function(){
      document.querySelectorAll('.app').forEach(function(a){ a.classList.remove('active'); });
      el.classList.add('active');
      selectedApp = el.getAttribute('data-app') || 'UPI Demo';
    });
  });

  form.addEventListener('submit', function(e){
    e.preventDefault();
    errBox.style.display = 'none';
    var num = Number(amtInput.value);
    if(!num || num <= 0){
      errBox.textContent = 'Please enter a valid fee amount greater than ₹0.';
      errBox.style.display = 'block';
      return;
    }
    payBtn.disabled = true;
    payBtn.textContent = 'Confirming Demo Payment...';

    fetch('/api/finance-ai/qr-session/' + encodeURIComponent(token) + '/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: num, appName: selectedApp, paymentPlan: selectedPlan })
    })
    .then(function(r){ return r.json().then(function(d){ return { ok: r.ok, d: d }; }); })
    .then(function(res){
      if(!res.ok){
        errBox.textContent = (res.d && res.d.error) || 'Simulated payment failed.';
        errBox.style.display = 'block';
        payBtn.disabled = false;
        updateBtn();
        return;
      }
      var rec = res.d.receipt || {};
      var bal = res.d.balanceSummary ? res.d.balanceSummary.balanceRemaining : 0;
      form.style.display = 'none';
      doneBox.style.display = 'block';
      doneBox.innerHTML =
        '<span class="badge">Simulated Payment Recorded</span>' +
        '<h2 style="font-size:26px;margin:10px 0 4px">₹' + Number(rec.amountPaid || num).toLocaleString('en-IN') + '</h2>' +
        '<p style="font-size:12px;color:#64748b;margin:0">No real money deducted • Desktop screen updated automatically</p>' +
        '<div class="rcpt">' +
          '<div><span style="color:#64748b">Student</span><strong>${escHtml(studentName)}</strong></div>' +
          '<div><span style="color:#64748b">Receipt No</span><strong style="font-family:monospace;color:#4338ca">' + (rec.receiptNumber || '') + '</strong></div>' +
          '<div><span style="color:#64748b">Transaction Ref</span><span style="font-family:monospace">' + (rec.transactionRef || '') + '</span></div>' +
          '<div><span style="color:#64748b">Updated Balance</span><strong>₹' + Number(bal).toLocaleString('en-IN') + '</strong></div>' +
        '</div>';
    })
    .catch(function(){
      errBox.textContent = 'Network error. Please try again.';
      errBox.style.display = 'block';
      payBtn.disabled = false;
      updateBtn();
    });
  });
})();
</script>
</body>
</html>`;

    res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
  } catch (err) {
    console.error('QR mobile page error:', err);
    res.status(500).send('Unable to load QR mobile payment screen.');
  }
}
