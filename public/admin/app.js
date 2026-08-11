import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import {
  getFirestore, collection, addDoc, onSnapshot, doc,
  updateDoc, deleteDoc, getDoc, getDocs
} from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";
import {
  getAuth, signInWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";

/* FIREBASE CONFIG */
const firebaseConfig = {
  apiKey: "AIzaSyB9hIGLO6raFu3QAyMlHS__s7Q-xCW0JRo",
  authDomain: "shop-dash-1cb86.firebaseapp.com",
  projectId: "shop-dash-1cb86",
  storageBucket: "shop-dash-1cb86.firebasestorage.app",
  messagingSenderId: "574305844517",
  appId: "1:574305844517:web:b5aa3d4940e3face4f6ecc",
  measurementId: "G-PZMDJVD07C"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
let ledgerUnsubscribe = null;

/* LOGIN */
window.login = () => {
  signInWithEmailAndPassword(auth, "admin@shop.com", "admin@123")
    .then(() => location.href = "dashboard.html")
    .catch(err => alert(err.message));
};

/* LOGOUT */
window.logout = () => {
  signOut(auth)
    .then(() => {
      location.href = "login.html";
    })
    .catch((err) => {
      alert("Logout failed: " + err.message);
    });
};

/* CUSTOMER CACHE */
window._customersCache = [];

onSnapshot(collection(db, "customers"), snap => {
  window._customersCache = [];
  snap.forEach(d => {
    window._customersCache.push({ id: d.id, name: d.data().name });
  });
});

/* SEARCH SUGGESTIONS */
window.showCustomerSuggestions = function (inputEl) {
  const term = inputEl.value.toLowerCase();
  const rowId = inputEl.dataset.row;
  const box = document.getElementById("suggest-" + rowId);

  if (!term) { box.innerHTML = ""; return; }

  const matches = window._customersCache
    .filter(c => c.name.toLowerCase().includes(term))
    .slice(0, 5);

  box.innerHTML = matches.map(c => `
    <div onclick="selectCustomer('${rowId}','${c.id}','${c.name}')"
          style="background:white;border:1px solid #ddd;padding:6px;cursor:pointer">
      ${c.name}
    </div>`).join("");
};

window.selectCustomer = function (rowId, custId, custName) {
  const input = document.querySelector(`.custSearch[data-row='${rowId}']`);
  input.value = custName;
  input.dataset.custId = custId;
  document.getElementById("suggest-" + rowId).innerHTML = "";
};

/* ADD PRODUCT */
window.addProduct = async () => {
  await addDoc(collection(db, "inventory"), {
    name: pname.value,
    price: Number(pprice.value),
    stock: Number(pstock.value)
  });
};

/* =========================
    INVENTORY REALTIME + SEARCH
========================= */

const inventoryList = document.getElementById("inventoryList");
const productSearchInput = document.getElementById("productSearch");

let inventoryCache = [];

if (inventoryList) {

  onSnapshot(collection(db, "inventory"), snap => {

    inventoryCache = [];
    snap.forEach(d => {
      inventoryCache.push({ id: d.id, ...d.data() });
    });

    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("filter") === "lowstock") {
      renderInventory(inventoryCache.filter(p => p.stock <= 5));
    } else {
      renderInventory(inventoryCache);
    }
  });

  productSearchInput?.addEventListener("input", () => {
    const term = productSearchInput.value.toLowerCase();

    const filtered = inventoryCache.filter(p =>
      p.name.toLowerCase().includes(term)
    );

    renderInventory(filtered);
  });
}

function renderInventory(products) {

  let html = "";

  products.forEach(p => {

    html += `
      <tr>
        <td>${p.name}</td>
        <td>${p.price}</td>
        <td>${p.stock}</td>
        <td><button onclick="restockProduct('${p.id}', ${p.stock})" style="background: #28a745; padding: 4px 8px; font-size: 0.85rem; border-radius: 4px;">Restock</button></td>

        <td style="position:relative">
          <input type="text"
            class="custSearch"
            data-row="${p.id}"
            oninput="showCustomerSuggestions(this)">
          <div id="suggest-${p.id}"></div>
        </td>

        <td>
          <div class="qtyStepper">
            <button onclick="stepQty('${p.id}',-1)">−</button>
            <input id="qty-${p.id}" value="1">
            <button onclick="stepQty('${p.id}',1)">+</button>
          </div>
        </td>

        <td>
          <select id="pay-${p.id}" style="padding: 6px; border-radius: 6px; border: 1px solid #ccc; cursor: pointer; margin-right: 5px;">
            <option value="cash">💵 Cash</option>
            <option value="credit">📝 Credit</option>
          </select>
          <button onclick="sellProduct('${p.id}', ${p.stock})">Sell</button>
        </td>

        <td>
          <button onclick="deleteProduct('${p.id}')" style="background: #dc3545;">Remove</button>
        </td>
      </tr>`;
  });

  inventoryList.innerHTML = html;
}

/* RESTOCK PRODUCT */
window.restockProduct = async (id, currentStock) => {
  const amountStr = prompt("Enter amount to restock:");
  if (!amountStr) return;
  const amount = parseInt(amountStr);
  if (isNaN(amount) || amount <= 0) {
    alert("Invalid amount");
    return;
  }
  const pRef = doc(db, "inventory", id);
  await updateDoc(pRef, { stock: currentStock + amount });
  // alert("Restocked successfully!");
};
/* SELL PRODUCT */
// window.sellProduct = async (id, stock) => {

//   const qty = Number(document.getElementById("qty-" + id).value);
//   const custInput = document.querySelector(`.custSearch[data-row='${id}']`);
//   const customerId = custInput?.dataset.custId;

//   if (!customerId) return alert("Select customer");

//   const paymentType = document.getElementById("pay-" + id).checked ? "credit" : "cash";

//   const row = document.getElementById("qty-" + id).closest("tr");
//   const productName = row.children[0].innerText;
//   const price = Number(row.children[1].innerText);

//   await updateDoc(doc(db, "inventory", id), {
//     stock: stock - qty
//   });

//   await addDoc(collection(db, "customers", customerId, "ledger"), {
//     product: productName,
//     qty: qty,
//     amount: qty * price,
//     paymentType,
//     date: new Date()
//   });
// };
window.sellProduct = async (id, stock) => {

  const qty = Number(document.getElementById("qty-" + id).value);
  const custInput = document.querySelector(`.custSearch[data-row='${id}']`);
  const customerId = custInput?.dataset.custId;

  if (!customerId) return alert("Select customer");

  if (qty <= 0) return alert("Invalid quantity");

  if (qty > stock) return alert("Not enough stock available");

  const paymentType = document.getElementById("pay-" + id).value;

  const row = document.getElementById("qty-" + id).closest("tr");
  const productName = row.children[0].innerText;
  const price = Number(row.children[1].innerText);

  const itemTotal = qty * price;

  // 🔥 Update inventory first
  await updateDoc(doc(db, "inventory", id), {
    stock: stock - qty
  });

  // 🔥 Record ledger entry for both cash and credit sales
  const ledgerRef = collection(db, "customers", customerId, "ledger");

  await addDoc(ledgerRef, {
    productId: id,
    product: productName,
    qty: qty,
    amount: itemTotal,
    paymentType: paymentType, // "cash" or "credit"
    date: new Date(),
    status: "active"
  });

};
/* =========================
    LEDGER BILL CALCULATION
========================= */

function getEntryTimestamp(entry) {
  const d = entry.date || entry.rawDate;
  return d?.seconds ?? 0;
}

function getEntryPaymentType(entry) {
  return entry.paymentType || entry.type;
}

function computeBillBreakdown(entries, caller = "unknown") {
  const active = entries
    .filter(e => e.status !== "closed")
    .sort((a, b) => getEntryTimestamp(a) - getEntryTimestamp(b));

  let runningBalance = 0;
  let lastSettlementIndex = -1;
  const walkSteps = [];

  active.forEach((entry, index) => {
    const type = getEntryPaymentType(entry);
    const amount = Number(entry.amount) || 0;
    if (type === "credit") runningBalance += amount;
    else if (type === "advance") runningBalance -= amount;

    walkSteps.push({ index, type: type || "unknown", amount, runningBalance });

    if (runningBalance === 0) lastSettlementIndex = index;
  });

  const currentPeriod = lastSettlementIndex === -1
    ? active
    : active.slice(lastSettlementIndex + 1);

  let currentCharges = 0;
  let advanceApplied = 0;
  const currentCreditItems = [];

  currentPeriod.forEach(entry => {
    const type = getEntryPaymentType(entry);
    const amount = Number(entry.amount) || 0;
    if (type === "credit") {
      currentCharges += amount;
      currentCreditItems.push(entry);
    } else if (type === "advance") {
      advanceApplied += amount;
    }
  });

  const result = {
    pendingBalance: 0,
    currentCharges,
    advanceApplied,
    netOutstanding: currentCharges - advanceApplied,
    currentCreditItems,
    currentPeriod,
    hasEntries: active.length > 0,
    lastSettlementIndex,
    totalActiveEntries: active.length,
    currentPeriodSize: currentPeriod.length
  };

  // #region agent log
  fetch('http://127.0.0.1:7489/ingest/eeab04d1-0536-49e5-8079-220648491250',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'49c488'},body:JSON.stringify({sessionId:'49c488',location:'app.js:computeBillBreakdown',message:'bill breakdown computed',data:{caller,activeCount:active.length,lastSettlementIndex,walkSteps,result:{pendingBalance:result.pendingBalance,currentCharges:result.currentCharges,advanceApplied:result.advanceApplied,netOutstanding:result.netOutstanding,currentPeriodSize:result.currentPeriodSize,creditItemCount:result.currentCreditItems.length}},timestamp:Date.now(),hypothesisId:'H1-H5'})}).catch(()=>{});
  // #endregion

  return result;
}

/* =========================
    BILLING TABLE
========================= */

const billingTable = document.getElementById("billingTable");
const paidBillsTable = document.getElementById("paidBillsTable");

if (billingTable) {

  window._billingLedgerListeners = window._billingLedgerListeners || {};

  onSnapshot(collection(db, "customers"), snap => {
    
    snap.docChanges().forEach(change => {
      const cDoc = change.doc;
      const cust = cDoc.data();
      const rowId = "row-" + cDoc.id;
      const paidRowId = "paid-row-" + cDoc.id;

      if (change.type === "removed") {
        if (window._billingLedgerListeners[cDoc.id]) {
          window._billingLedgerListeners[cDoc.id]();
          delete window._billingLedgerListeners[cDoc.id];
        }
        const oldRow = document.getElementById(rowId);
        const oldPaidRow = document.getElementById(paidRowId);
        if (oldRow) oldRow.remove();
        if (oldPaidRow) oldPaidRow.remove();
        return;
      }

      if (change.type === "modified" && window._billingLedgerListeners[cDoc.id]) {
        window._billingLedgerListeners[cDoc.id]();
        delete window._billingLedgerListeners[cDoc.id];
      }

      if (change.type === "added" || change.type === "modified") {
        const ledgerRef = collection(db, "customers", cDoc.id, "ledger");
        
        window._billingLedgerListeners[cDoc.id] = onSnapshot(ledgerRef, ledgerSnap => {
          const entries = [];
          ledgerSnap.forEach(l => entries.push(l.data()));

          const { netOutstanding: total, hasEntries } = computeBillBreakdown(entries, `billing:${cDoc.id}`);

          const oldRow = document.getElementById(rowId);
          const oldPaidRow = document.getElementById(paidRowId);

          if (total <= 0) {
            if (oldRow) oldRow.remove();
            
            if (hasEntries && paidBillsTable) {
              const statusText = total === 0 ? "✅ Cleared" : "✅ Cleared (Advance: ₹ " + Math.abs(total) + ")";
              const paidHtml = `
                <tr id="${paidRowId}" style="background-color:#e6ffe6;">
                  <td>${cust.name}</td>
                  <td>${statusText}</td>
                  <td><button onclick="showCustomerLedger('${cDoc.id}','${cust.name}')">Details</button></td>
                </tr>`;
              if (oldPaidRow) oldPaidRow.outerHTML = paidHtml;
              else paidBillsTable.insertAdjacentHTML('beforeend', paidHtml);
            } else if (oldPaidRow) {
              oldPaidRow.remove();
            }
            return;
          }

          if (oldPaidRow) oldPaidRow.remove();

          const highlightStyle = total > 500 ? 'style="background-color:#ffe5e5;color:#b30000;font-weight:bold;"' : '';
          const html = `
            <tr id="${rowId}" ${highlightStyle}>
              <td>${cust.name}</td>
              <td>₹ ${total}</td>
              <td><button onclick="showCustomerLedger('${cDoc.id}','${cust.name}')">Details</button></td>
            </tr>`;

          if (oldRow) oldRow.outerHTML = html;
          else billingTable.insertAdjacentHTML('beforeend', html);
        });
      }
    });
  });
}

/* =========================
    LEDGER MODAL + PDF + RETURN + FILTER
========================= */

let currentLedgerData = [];
let currentLedgerDocIds = [];
let currentCustomerId = "";
let currentCustomerName = "";

// window.showCustomerLedger = async (custId, custName) => {

//   currentCustomerId = custId;
//   currentCustomerName = custName;

//   const ledgerRef = collection(db, "customers", custId, "ledger");

//   onSnapshot(ledgerRef, snap => {

//     currentLedgerData = [];
//     currentLedgerDocIds = [];

//     let rowsHTML = `
//       <div style="margin-bottom:10px">
//         Filter Type:
//         <select id="ledgerFilter" onchange="filterLedger()">
//           <option value="all">All</option>
//           <option value="cash">Cash</option>
//           <option value="credit">Credit</option>
//         </select>
//       </div>
//     `;

//     // rowsHTML += `
//     //   <table style="width:100%; border-collapse: collapse;">
//     //     <thead>
//     //       <tr style="background:#6b3fa0; color:#fff;">
//     //         <th style="padding:6px; border:1px solid #ddd;">Date</th>
//     //         <th style="padding:6px; border:1px solid #ddd;">Product</th>
//     //         <th style="padding:6px; border:1px solid #ddd;">Qty</th>
//     //         <th style="padding:6px; border:1px solid #ddd;">Amount</th>
//     //         <th style="padding:6px; border:1px solid #ddd;">Payment</th>
//     //         <th style="padding:6px; border:1px solid #ddd;">Return</th>
//     //       </tr>
//     //     </thead>
//     //     <tbody>
//     // `;

//     snap.forEach(d => {
//       const r = d.data();
//       const id = d.id;

//       const formattedDate = new Date(r.date.seconds * 1000).toLocaleDateString("en-GB");

//       currentLedgerDocIds.push(id);
//       currentLedgerData.push({
//         id,
//         date: formattedDate,
//         product: r.product,
//         qty: r.qty,
//         amount: r.amount,
//         type: r.paymentType
//       });

//       rowsHTML += `
//         <tr data-type="${r.paymentType}">
//           <td style="padding:6px; border:1px solid #ddd;">${formattedDate}</td>
//           <td style="padding:6px; border:1px solid #ddd;">${r.product}</td>
//           <td style="padding:6px; border:1px solid #ddd;">${r.qty}</td>
//           <td style="padding:6px; border:1px solid #ddd;">${r.amount}</td>
//           <td style="padding:6px; border:1px solid #ddd;">${r.paymentType}</td>
//           <td style="padding:6px; border:1px solid #ddd;">
//             ${r.qty > 0 ? `<button onclick="processReturn('${id}', ${r.qty}, '${r.product}')">Return</button>` : "N/A"}
//           </td>
//         </tr>
//       `;
//     });

//     // rowsHTML += `</tbody></table>`;

//     document.getElementById("ledgerBody").innerHTML = rowsHTML;

//     document.getElementById("modalCustomerName").innerText = custName + " Ledger";

//     document.getElementById("billModal").style.display = "block";
//   });
// };
window.showCustomerLedger = async (custId, custName) => {

  currentCustomerId = custId;
  currentCustomerName = custName;

  const ledgerRef = collection(db, "customers", custId, "ledger");

  // 🔴 Important: old listener remove karo
  if (window.ledgerUnsubscribe) {
    window.ledgerUnsubscribe();
  }

  window.ledgerUnsubscribe = onSnapshot(ledgerRef, snap => {

    currentLedgerData = [];
    currentLedgerDocIds = [];

    let rowsHTML = "";

    // Collect all active entries first
    const allEntries = [];
    snap.forEach(d => {
      const r = d.data();
      if (r.status === "closed") return;
      allEntries.push({ id: d.id, data: r });
    });

    // Sort by date (oldest first)
    allEntries.sort((a, b) => {
      const aTime = a.data.date?.seconds ?? 0;
      const bTime = b.data.date?.seconds ?? 0;
      return bTime - aTime;
    });

    // Build data arrays and HTML from sorted entries
    allEntries.forEach(({ id, data: r }) => {

      const formattedDate = new Date(r.date.seconds * 1000)
        .toLocaleDateString("en-GB");

      currentLedgerDocIds.push(id);

      currentLedgerData.push({
        id,
        rawDate: r.date,
        date: formattedDate,
        product: r.product,
        qty: r.qty,
        amount: r.amount,
        type: r.paymentType
      });

      rowsHTML += `
        <tr data-type="${r.paymentType}">
          <td>${formattedDate}</td>
          <td>${r.product}</td>
          <td>${r.qty}</td>
          <td>${r.amount}</td>
          <td>${r.paymentType}</td>
          <td>
            ${r.qty > 0 
              ? `<button onclick="processReturn('${id}', ${r.qty}, '${r.product}')">Return</button>` 
              : "N/A"}
          </td>
        </tr>
      `;
    });

    const breakdown = computeBillBreakdown(
      currentLedgerData.map(d => ({
        date: d.rawDate,
        paymentType: d.type,
        amount: d.amount,
        status: "active",
        qty: d.qty,
        product: d.product
      })),
      `modal:${custId}`
    );

    // #region agent log
    fetch('http://127.0.0.1:7489/ingest/eeab04d1-0536-49e5-8079-220648491250',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'49c488'},body:JSON.stringify({sessionId:'49c488',location:'app.js:showCustomerLedger',message:'modal row vs period mismatch check',data:{custId,displayedRowCount:currentLedgerData.length,currentPeriodSize:breakdown.currentPeriod.length,displayedTotal:currentLedgerData.reduce((s,d)=>{if(d.type==='credit')return s+d.amount;if(d.type==='advance')return s-d.amount;return s;},0),breakdownNet:breakdown.netOutstanding},timestamp:Date.now(),hypothesisId:'H8'})}).catch(()=>{});
    // #endregion

    const net = breakdown.netOutstanding;
    window._currentNetOutstanding = net; // Save for clearAdvancePhysically
    const adjustedBill = net > 0 ? net : 0;
    const advanceBalance = net < 0 ? Math.abs(net) : 0;

    const summaryHTML = `
        <tr style="background:#f3eef8;font-weight:bold;">
          <td colspan="3">Current Bill: ₹ ${adjustedBill.toFixed(2)}</td>
          <td colspan="3">Advance Balance: ₹ ${advanceBalance.toFixed(2)}</td>
        </tr>`;

    document.getElementById("ledgerBody").innerHTML = summaryHTML + rowsHTML;

    document.getElementById("modalCustomerName").innerText =
      custName + " Ledger";

    document.getElementById("billModal").style.display = "block";

    const deleteLedgerBtn = document.getElementById("deleteLedgerBtn");
    const clearAdvanceBtn = document.getElementById("clearAdvanceBtn");
    
    if (deleteLedgerBtn) {
      const noCredit = net <= 0;
      deleteLedgerBtn.style.display = noCredit ? "inline-block" : "none";
    }
    if (clearAdvanceBtn) {
      const hasAdvance = net < 0;
      clearAdvanceBtn.style.display = hasAdvance ? "inline-block" : "none";
    }
  });
};

/* FILTER FUNCTION */
window.filterLedger = () => {
  const filterValue = document.getElementById("ledgerFilter").value;
  const rows = document.querySelectorAll("#ledgerBody tbody tr");

  rows.forEach(row => {
    const type = row.getAttribute("data-type");
    if (filterValue === "all" || type === filterValue) {
      row.style.display = "";
    } else {
      row.style.display = "none";
    }
  });
};

/* DELETE LEDGER */
window.deleteLedger = async () => {
  if (!currentCustomerId) return;

  // Re-check condition fresh from DB before deleting
  const ledgerRef = collection(db, "customers", currentCustomerId, "ledger");
  const ledgerSnap = await getDocs(ledgerRef);

  let netBalance = 0;

  ledgerSnap.forEach(d => {
    const data = d.data();
    if (data.status === "closed") return;
    const type = data.paymentType || data.type;
    const amt = Number(data.amount) || 0;
    if (type === "credit") netBalance += amt;
    else if (type === "advance" || type === "payment") netBalance -= amt;
  });

  if (netBalance > 0) {
    alert("Cannot delete ledger. Credit balance is still positive.");
    return;
  }

  const confirmed = confirm(`Are you sure you want to permanently delete the entire ledger for ${currentCustomerName}? This cannot be undone.`);
  if (!confirmed) return;

  // Delete all ledger docs
  const deletePromises = [];
  ledgerSnap.forEach(d => {
    deletePromises.push(deleteDoc(doc(db, "customers", currentCustomerId, "ledger", d.id)));
  });
  await Promise.all(deletePromises);

  alert("Ledger deleted successfully.");
  document.getElementById("billModal").style.display = "none";
};

/* CLEAR ADVANCE PHYSICALLY */
window.clearAdvancePhysically = async () => {
  if (!currentCustomerId) return;
  
  if (window._currentNetOutstanding >= 0) {
    alert("No advance balance to clear.");
    return;
  }
  
  const advanceAmount = Math.abs(window._currentNetOutstanding);
  const confirmed = confirm(`Clear the advance balance of ₹${advanceAmount.toFixed(2)} physically (return cash to customer)?`);
  if (!confirmed) return;

  try {
    await addDoc(collection(db, "customers", currentCustomerId, "ledger"), {
      date: new Date().toLocaleDateString("en-GB"),
      rawDate: new Date().toISOString(),
      product: "Advance Cleared (Physical Refund)",
      qty: 1,
      amount: advanceAmount,
      type: "credit", 
      paymentType: "credit",
      status: "active"
    });
    alert("Advance balance cleared physically.");
    document.getElementById("billModal").style.display = "none";
  } catch (err) {
    console.error("Error clearing advance", err);
    alert("Failed to clear advance.");
  }
};

/* RETURN PROCESS */
// window.processReturn = async (ledgerId, maxQty, productName) => {

//   // 🔐 STEP 1: Admin PIN check
//   const pin = prompt("Enter Admin PIN to process return:");

//   if (pin !== "25464091") {
//     alert("Invalid PIN. Return cancelled.");
//     return;
//   }

//   // 📦 STEP 2: Quantity input
//   let qtyToReturn = prompt(`Enter quantity to return (max ${maxQty}):`, "1");

//   qtyToReturn = Number(qtyToReturn);

//   if (isNaN(qtyToReturn) || qtyToReturn < 1 || qtyToReturn > maxQty) {
//     alert("Invalid quantity");
//     return;
//   }

//   // 3️⃣ Get ledger doc
//   const ledgerDocRef = doc(db, "customers", currentCustomerId, "ledger", ledgerId);
//   const ledgerSnap = await getDoc(ledgerDocRef);

//   if (!ledgerSnap.exists()) {
//     alert("Ledger entry not found");
//     return;
//   }

//   const ledgerData = ledgerSnap.data();

//   // 4️⃣ Find inventory product
//   const inventorySnap = await getDocs(collection(db, "inventory"));
//   let inventoryDoc = null;

//   inventorySnap.forEach(docSnap => {
//     if (docSnap.data().name.trim().toLowerCase() === productName.trim().toLowerCase()) {
//       inventoryDoc = docSnap;
//     }
//   });

//   if (!inventoryDoc) {
//     alert("Product not found in inventory");
//     return;
//   }

//   // 5️⃣ Update stock
//   await updateDoc(doc(db, "inventory", inventoryDoc.id), {
//     stock: inventoryDoc.data().stock + qtyToReturn
//   });

//   // 6️⃣ Update ledger
//   if (ledgerData.qty === qtyToReturn) {
//     await deleteDoc(ledgerDocRef);
//   } else {
//     await updateDoc(ledgerDocRef, {
//       qty: ledgerData.qty - qtyToReturn,
//       amount: (ledgerData.amount / ledgerData.qty) * (ledgerData.qty - qtyToReturn)
//     });
//   }

//   alert(`Returned ${qtyToReturn} of ${productName} successfully!`);
// };
// window.processReturn = async (ledgerId, maxQty, productName) => {

//   const pin = prompt("Enter Admin PIN to process return:");

//   if (pin !== "25464091") {
//     alert("Invalid PIN. Return cancelled.");
//     return;
//   }

//   let qtyToReturn = prompt(`Enter quantity to return (max ${maxQty}):`, "1");
//   qtyToReturn = Number(qtyToReturn);

//   if (isNaN(qtyToReturn) || qtyToReturn < 1 || qtyToReturn > maxQty) {
//     alert("Invalid quantity");
//     return;
//   }

//   const ledgerDocRef = doc(db, "customers", currentCustomerId, "ledger", ledgerId);
//   const ledgerSnap = await getDoc(ledgerDocRef);

//   if (!ledgerSnap.exists()) {
//     alert("Ledger entry not found");
//     return;
//   }

//   const ledgerData = ledgerSnap.data();

//   // Update inventory
//   const inventorySnap = await getDocs(collection(db, "inventory"));
//   let inventoryDoc = null;

//   inventorySnap.forEach(docSnap => {
//     if (docSnap.data().name.trim().toLowerCase() === productName.trim().toLowerCase()) {
//       inventoryDoc = docSnap;
//     }
//   });

//   if (!inventoryDoc) {
//     alert("Product not found in inventory");
//     return;
//   }

//   await updateDoc(doc(db, "inventory", inventoryDoc.id), {
//     stock: inventoryDoc.data().stock + qtyToReturn
//   });

//   const ledgerRef = collection(db, "customers", currentCustomerId, "ledger");

//   const returnAmount = (ledgerData.amount / ledgerData.qty) * qtyToReturn;

//   // Instead of deleting, mark closed
//   await updateDoc(ledgerDocRef, { status: "closed" });

//   // Restore advance instead of deleting
//   await addDoc(ledgerRef, {
//     product: "Advance Restored (Return)",
//     qty: 0,
//     amount: returnAmount,
//     paymentType: "advance",
//     date: new Date(),
//     status: "active"
//   });

//   alert(`Returned ${qtyToReturn} of ${productName} successfully!`);
// };
window.processReturn = async (ledgerId, maxQty, productName) => {

  const pin = prompt("Enter Admin PIN to process return:");
  if (pin !== "25464091") {
    alert("Invalid PIN. Return cancelled.");
    return;
  }

  let qtyToReturn = prompt(`Enter quantity to return (max ${maxQty}):`, "1");
  qtyToReturn = Number(qtyToReturn);

  if (isNaN(qtyToReturn) || qtyToReturn < 1 || qtyToReturn > maxQty) {
    alert("Invalid quantity");
    return;
  }

  const ledgerDocRef = doc(db, "customers", currentCustomerId, "ledger", ledgerId);
  const ledgerSnap = await getDoc(ledgerDocRef);

  if (!ledgerSnap.exists()) {
    alert("Ledger entry not found");
    return;
  }

  const ledgerData = ledgerSnap.data();

  // 🔥 Only allow return for credit items
  if (ledgerData.paymentType !== "credit") {
    alert("Only sold items can be returned.");
    return;
  }

  // 🔥 Update inventory safely using productId
  if (ledgerData.productId) {
    const inventoryDocRef = doc(db, "inventory", ledgerData.productId);
    const invSnap = await getDoc(inventoryDocRef);

    if (invSnap.exists()) {
      await updateDoc(inventoryDocRef, {
        stock: invSnap.data().stock + qtyToReturn
      });
    }
  }

  const unitRate = ledgerData.amount / ledgerData.qty;
  const returnAmount = unitRate * qtyToReturn;

  // 🔥 Partial return support
  if (qtyToReturn === ledgerData.qty) {
    // Full return → close entry
    await updateDoc(ledgerDocRef, { status: "closed" });
  } else {
    // Partial return → reduce qty & amount
    await updateDoc(ledgerDocRef, {
      qty: ledgerData.qty - qtyToReturn,
      amount: ledgerData.amount - returnAmount
    });
  }

  alert(`Returned ${qtyToReturn} of ${productName} successfully!`);
};

/* =========================
   Adding CUSTOMERS LIST (CUSTOMERS PAGE)
========================= */
window.addCustomer = async function () {

  const nameInput = document.getElementById("cname");
  const emailInput = document.getElementById("cemail");
  const phoneInput = document.getElementById("cphone");

  const name = nameInput.value.trim();
  const email = emailInput?.value.trim() || "";
  const phone = phoneInput?.value.trim() || "";

  if (!name) {
    alert("Enter customer name");
    return;
  }

  if (!email && !phone) {
    alert("Either email or phone number is compulsory");
    return;
  }

  await addDoc(collection(db, "customers"), {
    name: name,
    email: email,
    phone: phone
  });

  nameInput.value = "";
  if (emailInput) emailInput.value = "";
  if (phoneInput) phoneInput.value = "";
};

/* =========================
   CUSTOMERS LIST (CUSTOMERS PAGE)
========================= */
const customersTable = document.getElementById("customersTable");

if (customersTable) {

  onSnapshot(collection(db, "customers"), snap => {

    let html = "";

    snap.forEach(d => {
      const c = d.data();

      html += `
        <tr>
          <td>${c.name}</td>
          <td>${c.email || "-"}</td>
          <td>${c.phone || "-"}</td>
          <td>
            <button onclick="openEditModal('${d.id}', '${c.name}', '${c.email || ''}', '${c.phone || ''}')" style="background: #28a745;">Edit</button>
            <button onclick="deleteCustomer('${d.id}')" style="background: #dc3545;">Remove</button>
          </td>
        </tr>`;
    });

    customersTable.innerHTML = html;
  });

}

/* DELETE CUSTOMER */
window.deleteCustomer = async (id) => {
  if (!confirm("Delete this customer?")) return;
  await deleteDoc(doc(db, "customers", id));
};

/* EDIT CUSTOMER */
// Exposed as _saveCustomerEdit so the modal in customers.html can call it
window._saveCustomerEdit = async (id, name, email, phone) => {
  await updateDoc(doc(db, "customers", id), {
    name: name,
    email: email,
    phone: phone
  });
};

// Legacy alias kept for backward compatibility (now handled by modal)
window.editCustomer = async (id, currentName, currentEmail, currentPhone) => {
  // Calls openEditModal defined in the customers.html inline script
  if (typeof openEditModal === "function") {
    openEditModal(id, currentName, currentEmail, currentPhone);
  }
};

/* DELETE PRODUCT (PIN PROTECTED) */
window.deleteProduct = async (id) => {

  const pin = prompt("Enter Admin PIN to delete product:");

  if (pin !== "25464091") {
    alert("Invalid PIN. Product not deleted.");
    return;
  }

  if (!confirm("Delete this product permanently?")) return;

  await deleteDoc(doc(db, "inventory", id));

  alert("Product deleted successfully");
};

/* QUANTITY STEPPER */
window.stepQty = (id, step) => {
  const qtyInput = document.getElementById("qty-" + id);
  let val = Number(qtyInput.value) + step;
  if (val < 1) val = 1;
  qtyInput.value = val;
};

//generate PDF from ledger
// window.generatePDF = function () {

//   if (!currentLedgerData || currentLedgerData.length === 0) {
//     alert("No data available to generate PDF.");
//     return;
//   }

//   const { jsPDF } = window.jspdf;
//   const doc = new jsPDF();

//   let y = 20;

//   // 🔷 HEADER
//   doc.setFillColor(43, 104, 126);
//   doc.rect(0, 0, 210, 30, "F");

//   doc.setTextColor(255, 255, 255);
//   doc.setFontSize(22);
//   doc.text("INVOICE", 15, 20);

//   doc.setFontSize(12);
//   doc.text("Gulati Traders", 150, 15);
//   doc.text("Shiamgir", 150, 20);
//   doc.text("Phone: xxx", 150, 25);

//   doc.setTextColor(0, 0, 0);

//   y = 40;

//   // 🔷 BILL INFO
//   doc.setFontSize(12);
//   doc.text("Invoice No: " + Math.floor(Math.random() * 100000), 15, y);
//   doc.text("Date: " + new Date().toLocaleDateString("en-GB"), 150, y);

//   y += 10;

//   doc.text("Bill To:", 15, y);
//   y += 6;
//   doc.text(currentCustomerName, 15, y);

//   y += 15;

//   // 🔷 TABLE HEADER BACKGROUND
//   doc.setFillColor(230, 230, 230);
//   doc.rect(10, y - 5, 190, 8, "F");

//   // 🔷 COLUMN HEADERS (Proper Spacing)
//   doc.setFontSize(11);
//   doc.text("Date", 12, y);
//   doc.text("Item", 40, y);
//   doc.text("Qty", 120, y);
//   doc.text("Rate", 140, y);
//   doc.text("Amount", 165, y);

//   y += 10;

//   let subtotal = 0;

//   // currentLedgerData.forEach((item) => {

//   //   const rate = item.amount / item.qty;
//   //   subtotal += item.amount;

//   //   doc.text(item.date, 12, y);
//   //   doc.text(item.product.substring(0, 25), 40, y); // prevent overflow
//   //   doc.text(String(item.qty), 120, y);
//   //   doc.text("Rs " + rate.toFixed(2), 140, y);
//   //   doc.text("Rs " + item.amount.toFixed(2), 165, y);

//   //   y += 8;
//   // });
//   currentLedgerData.forEach((item) => {

//   // Only show credit items
//   if (item.type !== "credit") return;

//   const rate = item.amount / item.qty;
//   subtotal += item.amount;

//   doc.text(item.date, 12, y);
//   doc.text(item.product.substring(0, 25), 40, y);
//   doc.text(String(item.qty), 120, y);
//   doc.text("Rs " + rate.toFixed(2), 140, y);
//   doc.text("Rs " + item.amount.toFixed(2), 165, y);

//   y += 8;
// });

//   y += 10;

//   // 🔷 TOTAL SECTION
//   doc.line(120, y - 5, 195, y - 5);

//   doc.setFontSize(13);
//   doc.text("Total:", 140, y);
//   doc.text("Rs " + subtotal.toFixed(2), 165, y);

//   y += 20;

//   // 🔷 FOOTER
//   doc.setFillColor(43, 104, 126);
//   doc.rect(0, 280, 210, 15, "F");

//   doc.setTextColor(255, 255, 255);
//   doc.setFontSize(10);
//   doc.text("Thank you for your business!", 70, 290);

//   doc.save(currentCustomerName + "_Invoice.pdf");
// };
// window.generatePDF = function () {

//   if (!currentLedgerData || currentLedgerData.length === 0) {
//     alert("No data available to generate PDF.");
//     return;
//   }

//   const { jsPDF } = window.jspdf;
//   const doc = new jsPDF();

//   let y = 20;

//   // 🔷 HEADER
//   doc.setFillColor(43, 104, 126);
//   doc.rect(0, 0, 210, 30, "F");

//   doc.setTextColor(255, 255, 255);
//   doc.setFontSize(22);
//   doc.text("INVOICE", 15, 20);

//   doc.setFontSize(12);
//   doc.text("Gulati Traders", 150, 15);
//   doc.text("Shiamgir", 150, 20);
//   doc.text("Phone: xxx", 150, 25);

//   doc.setTextColor(0, 0, 0);

//   y = 40;

//   doc.setFontSize(12);
//   doc.text("Invoice No: " + Math.floor(Math.random() * 100000), 15, y);
//   doc.text("Date: " + new Date().toLocaleDateString("en-GB"), 150, y);

//   y += 10;

//   doc.text("Bill To:", 15, y);
//   y += 6;
//   doc.text(currentCustomerName, 15, y);

//   y += 15;

//   // 🔷 TABLE HEADER
//   doc.setFillColor(230, 230, 230);
//   doc.rect(10, y - 5, 190, 8, "F");

//   doc.setFontSize(11);
//   doc.text("Date", 12, y);
//   doc.text("Item", 40, y);
//   doc.text("Qty", 120, y);
//   doc.text("Rate", 140, y);
//   doc.text("Amount", 165, y);

//   y += 10;

//   let creditTotal = 0;
//   let paymentTotal = 0;

//   // 🔥 Calculate totals properly
//   currentLedgerData.forEach((item) => {

//     if (item.type === "credit") {
//       creditTotal += item.amount;

//       const rate = item.amount / item.qty;

//       doc.text(item.date, 12, y);
//       doc.text(item.product.substring(0, 25), 40, y);
//       doc.text(String(item.qty), 120, y);
//       doc.text("Rs " + rate.toFixed(2), 140, y);
//       doc.text("Rs " + item.amount.toFixed(2), 165, y);

//       y += 8;
//     }

//     if (item.type === "payment") {
//       paymentTotal += item.amount;
//     }

//   });

//   const finalAmount = creditTotal - paymentTotal;

//   y += 10;

//   // 🔷 TOTAL SECTION
//   doc.line(120, y - 5, 195, y - 5);

//   doc.setFontSize(13);
//   doc.text("Total:", 140, y);
//   doc.text("Rs " + finalAmount.toFixed(2), 165, y);

//   y += 20;

//   // 🔷 FOOTER
//   doc.setFillColor(43, 104, 126);
//   doc.rect(0, 280, 210, 15, "F");

//   doc.setTextColor(255, 255, 255);
//   doc.setFontSize(10);
//   doc.text("Thank you for your business!", 70, 290);

//   doc.save(currentCustomerName + "_Invoice.pdf");
// };

window.generatePDF = function () {

  if (!currentLedgerData || currentLedgerData.length === 0) {
    alert("No data available to generate PDF.");
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  let y = 20;

  // 🔷 HEADER
  doc.setFillColor(43, 104, 126);
  doc.rect(0, 0, 210, 30, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.text("INVOICE", 15, 20);

  doc.setFontSize(12);
  doc.text("Gulati Traders", 150, 15);
  doc.text("Shiamgir", 150, 20);
  doc.text("Phone: xxx", 150, 25);

  doc.setTextColor(0, 0, 0);

  y = 40;

  doc.setFontSize(12);
  doc.text("Invoice No: " + Math.floor(Math.random() * 100000), 15, y);
  doc.text("Date: " + new Date().toLocaleDateString("en-GB"), 150, y);

  y += 10;

  doc.text("Bill To:", 15, y);
  y += 6;
  doc.text(currentCustomerName, 15, y);

  y += 15;

  // 🔷 TABLE HEADER
  doc.setFillColor(230, 230, 230);
  doc.rect(10, y - 5, 190, 8, "F");

  doc.setFontSize(11);
  doc.text("Date", 12, y);
  doc.text("Item", 40, y);
  doc.text("Qty", 120, y);
  doc.text("Rate", 140, y);
  doc.text("Amount", 165, y);

  y += 10;

  // let creditTotal = 0;
  // let paymentTotal = 0;

const breakdown = computeBillBreakdown(
  currentLedgerData.map(d => ({
    date: d.rawDate,
    paymentType: d.type,
    amount: d.amount,
    status: "active",
    qty: d.qty,
    product: d.product,
    dateLabel: d.date
  })),
  `pdf:${currentCustomerId}`
);

const { pendingBalance: previousBalance, currentCharges: currentBillTotal, advanceApplied: advanceCurrent, netOutstanding: netBalance, currentCreditItems } = breakdown;

currentCreditItems.forEach((item) => {
  const rate = item.qty > 0 ? item.amount / item.qty : 0;
  const dateStr = item.dateLabel
    || (item.date ? new Date(item.date.seconds * 1000).toLocaleDateString("en-GB") : "");

  doc.text(dateStr, 12, y);
  doc.text((item.product || "").substring(0, 25), 40, y);
  doc.text(String(item.qty), 120, y);
  doc.text("Rs " + rate.toFixed(2), 140, y);
  doc.text("Rs " + item.amount.toFixed(2), 165, y);

  y += 8;
});

y += 10;
doc.line(110, y - 5, 195, y - 5);
doc.setFontSize(11);

doc.text("Current Bill Total:", 120, y);
doc.text("Rs " + currentBillTotal.toFixed(2), 165, y);
y += 8;

if (advanceCurrent > 0) {
  doc.text("Advance :", 120, y);
  doc.text("Rs -" + advanceCurrent.toFixed(2), 165, y);
  y += 8;
}

doc.line(120, y - 2, 195, y - 2);
y += 8;
doc.setFontSize(13);

const adjustedBillPdf = netBalance > 0 ? netBalance : 0;
const advanceBalancePdf = netBalance < 0 ? Math.abs(netBalance) : 0;

doc.text("Current Bill:", 120, y);
doc.text("Rs " + adjustedBillPdf.toFixed(2), 165, y);
y += 8;

doc.text("Advance Balance:", 120, y);
doc.text("Rs " + advanceBalancePdf.toFixed(2), 165, y);

y += 20;
// 🔷 FOOTER
doc.setFillColor(43, 104, 126);
doc.rect(0, 280, 210, 15, "F");

doc.setTextColor(255, 255, 255);
doc.setFontSize(10);
doc.text("Thank you for your business!", 70, 290);

doc.save(currentCustomerName + "_Invoice.pdf");
};

window.generateFullLedgerPDF = function () {
  if (!currentLedgerData || currentLedgerData.length === 0) {
    alert("No data available to generate Ledger.");
    return;
  }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  let y = 20;

  // Header
  doc.setFillColor(43, 104, 126);
  doc.rect(0, 0, 210, 30, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.text("FULL CUSTOMER LEDGER", 15, 20);
  doc.setFontSize(12);
  doc.text("Gulati Traders", 150, 15);
  doc.text("Shiamgir", 150, 20);
  doc.setTextColor(0, 0, 0);

  y = 40;
  doc.setFontSize(12);
  doc.text("Ledger For: " + currentCustomerName, 15, y);
  doc.text("Date: " + new Date().toLocaleDateString("en-GB"), 150, y);
  
  y += 15;
  
  // Table Header
  doc.setFillColor(230, 230, 230);
  doc.rect(10, y - 5, 190, 8, "F");
  doc.setFontSize(11);
  doc.text("Date", 12, y);
  doc.text("Item / Description", 40, y);
  doc.text("Type", 110, y);
  doc.text("Qty", 140, y);
  doc.text("Amount", 165, y);
  y += 10;

  let totalOutstanding = 0;
  
  currentLedgerData.sort((a, b) => a.rawDate.seconds - b.rawDate.seconds);
  currentLedgerData.forEach((item) => {
    doc.text(item.date, 12, y);
    doc.text(item.product.substring(0, 25), 40, y);

    if (item.type === "credit") {
      doc.text("Purchase", 110, y);
      doc.text(String(item.qty), 140, y);
      doc.text("Rs " + item.amount.toFixed(2), 165, y);
      totalOutstanding += item.amount;
    } else {
      doc.text("Payment", 110, y);
      doc.text("-", 140, y);
      doc.setTextColor(0, 128, 0);
      doc.text("Rs -" + item.amount.toFixed(2), 165, y);
      doc.setTextColor(0, 0, 0);
      totalOutstanding -= item.amount;
    }
    y += 8;

    // Handle page breaks
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
  });

  y += 10;
  doc.line(110, y - 5, 195, y - 5);
  doc.setFontSize(13);
  
  const adjustedBillLedger = totalOutstanding > 0 ? totalOutstanding : 0;
  const advanceBalanceLedger = totalOutstanding < 0 ? Math.abs(totalOutstanding) : 0;

  doc.text("Current Bill:", 120, y);
  doc.text("Rs " + adjustedBillLedger.toFixed(2), 165, y);
  y += 8;

  doc.text("Advance Balance:", 120, y);
  doc.text("Rs " + advanceBalanceLedger.toFixed(2), 165, y);

  doc.save(currentCustomerName + "_Full_Ledger.pdf");
};

// window.addPayment = async function () {

//   let amount = prompt("Enter payment amount:");

//   amount = Number(amount);

//   if (isNaN(amount) || amount <= 0) {
//     alert("Invalid amount");
//     return;
//   }

//   await addDoc(
//     collection(db, "customers", currentCustomerId, "ledger"),
//     {
//       product: "Payment",
//       qty: 0,
//       amount: amount,
//       paymentType: "payment",
//       date: new Date()
//     }
//   );

//   alert("Payment added successfully!");

// };
// window.addPayment = async function () {

//   const amountInput = prompt("Enter amount received from customer:");
//   const amount = Number(amountInput);

//   if (isNaN(amount) || amount <= 0) {
//     alert("Invalid amount");
//     return;
//   }

//   const ledgerRef = collection(db, "customers", currentCustomerId, "ledger");

//   // 🔥 Just add payment as advance entry
//   await addDoc(ledgerRef, {
//     product: "Payment Received",
//     qty: 0,
//     amount: amount,
//     paymentType: "advance",
//     date: new Date(),
//     status: "active"
//   });

//   alert("Payment added successfully!");

// };


window.addPayment = async function () {

  const amountInput = prompt("Enter amount received from customer:");
  const amount = Number(amountInput);

  if (isNaN(amount) || amount <= 0) {
    alert("Invalid amount");
    return;
  }

  const ledgerRef = collection(db, "customers", currentCustomerId, "ledger");

  await addDoc(ledgerRef, {
    product: "Payment Received",
    qty: 0,
    amount: amount,
    paymentType: "advance",
    date: new Date(),
    status: "active"
  });

  alert("Payment recorded successfully");

};
// Attach Add Payment button event
const paymentBtn = document.getElementById("addPaymentBtn");

if (paymentBtn) {
  paymentBtn.addEventListener("click", async () => {
    await window.addPayment();
  });
}

/* =========================
   ADMIN DASHBOARD OVERVIEW
========================= */
const dashboardContainer = document.querySelector(".dashboard-container");

if (dashboardContainer) {
  
  let customerStats = {};
  let customerLedgers = {};
  let currentActivityFilter = "cash";

  const updateDashboardDOM = () => {
    let totalRevenue = 0;
    let allRecentEntries = [];
    
    Object.values(customerStats).forEach(stat => {
      if (currentActivityFilter === "cash") {
        totalRevenue += (stat.cash || 0);
      } else if (currentActivityFilter === "credit") {
        totalRevenue += (stat.credit || 0);
      }
    });
    
    Object.values(customerLedgers).forEach(ledger => {
      allRecentEntries = allRecentEntries.concat(ledger);
    });
    
    const revEl = document.getElementById("totalRevenueAmount");
    if (revEl) revEl.innerText = "₹ " + totalRevenue.toFixed(2);
    
    // Filter by activity type (Cash or Credit)
    const filteredEntries = allRecentEntries.filter(r => {
      const type = (r.paymentType || "cash").toLowerCase();
      return type === currentActivityFilter;
    });
    
    // Render Recent Activity
    const getTimeMs = (d) => {
      if (!d) return 0;
      if (typeof d.toMillis === "function") return d.toMillis();
      if (typeof d.seconds === "number") return d.seconds * 1000;
      if (d instanceof Date) return d.getTime();
      if (typeof d === "string" || typeof d === "number") return new Date(d).getTime() || 0;
      return 0;
    };

    filteredEntries.sort((a, b) => {
      return getTimeMs(b.date) - getTimeMs(a.date);
    });
    
    const recent = filteredEntries.slice(0, 10);
    const tbody = document.getElementById("recentActivityTable");
    
    if (recent.length === 0) {
      tbody.innerHTML = `<tr><td colspan='6' style='text-align: center;'>No recent ${currentActivityFilter} activity.</td></tr>`;
    } else {
      let html = "";
      recent.forEach(r => {
        const ms = getTimeMs(r.date);
        const formattedDate = ms ? new Date(ms).toLocaleDateString("en-GB") : "Unknown";
        let badgeClass = "badge-cash";
        if (r.paymentType === "credit") badgeClass = "badge-credit";
        if (r.paymentType === "advance") badgeClass = "badge-advance";
        
        html += `
          <tr>
            <td>${formattedDate}</td>
            <td>${r.customerName}</td>
            <td>${r.product}</td>
            <td>${r.qty || '-'}</td>
            <td>₹ ${r.amount}</td>
            <td><span class="badge ${badgeClass}">${(r.paymentType || '').toUpperCase()}</span></td>
          </tr>
        `;
      });
      tbody.innerHTML = html;
    }
  };
  
  // Attach event listeners for activity toggle buttons
  const toggleCashBtn = document.getElementById("activityToggleCash");
  const toggleCreditBtn = document.getElementById("activityToggleCredit");
  
  if (toggleCashBtn && toggleCreditBtn) {
    toggleCashBtn.addEventListener("click", () => {
      if (currentActivityFilter !== "cash") {
        currentActivityFilter = "cash";
        toggleCashBtn.classList.add("active");
        toggleCreditBtn.classList.remove("active");
        updateDashboardDOM();
      }
    });
    
    toggleCreditBtn.addEventListener("click", () => {
      if (currentActivityFilter !== "credit") {
        currentActivityFilter = "credit";
        toggleCreditBtn.classList.add("active");
        toggleCashBtn.classList.remove("active");
        updateDashboardDOM();
      }
    });
  }

  const customerSelect = document.getElementById("dashboardCustomerSelect");
  
  if (customerSelect) {
    customerSelect.addEventListener("change", (e) => {
      const custId = e.target.value;
      const lookupResult = document.getElementById("customerLookupResult");
      if (!custId) {
        lookupResult.style.display = "none";
        return;
      }
      const stat = customerStats[custId];
      if (stat) {
        document.getElementById("lookupName").innerText = stat.name;
        document.getElementById("lookupCredit").innerText = "₹ " + stat.credit.toFixed(2);
        document.getElementById("lookupAdvance").innerText = "₹ " + stat.advance.toFixed(2);
        document.getElementById("lookupOutstanding").innerText = "₹ " + stat.outstanding.toFixed(2);
        lookupResult.style.display = "block";
      }
    });
  }

  // 1. Fetch Customers
  onSnapshot(collection(db, "customers"), (snap) => {
    document.getElementById("totalCustomersCount").innerText = snap.size;
    
    if (snap.size === 0) {
      updateDashboardDOM();
      return;
    }

    if (customerSelect) {
      const currentVal = customerSelect.value;
      customerSelect.innerHTML = '<option value="">Select a customer...</option>';
      snap.forEach(d => {
        customerSelect.innerHTML += `<option value="${d.id}">${d.data().name}</option>`;
      });
      customerSelect.value = currentVal; // Restore selection
    }

    window._dashLedgerListeners = window._dashLedgerListeners || {};

    snap.docChanges().forEach(change => {
      const cDoc = change.doc;
      const cData = cDoc.data();
      
      if (change.type === "removed") {
        if (window._dashLedgerListeners[cDoc.id]) {
          window._dashLedgerListeners[cDoc.id]();
          delete window._dashLedgerListeners[cDoc.id];
        }
        delete customerStats[cDoc.id];
        delete customerLedgers[cDoc.id];
        updateDashboardDOM();
        return;
      }

      if (change.type === "modified" && window._dashLedgerListeners[cDoc.id]) {
        window._dashLedgerListeners[cDoc.id]();
        delete window._dashLedgerListeners[cDoc.id];
      }

      if (change.type === "added" || change.type === "modified") {
        const ledgerRef = collection(db, "customers", cDoc.id, "ledger");
        
        window._dashLedgerListeners[cDoc.id] = onSnapshot(ledgerRef, (ledgerSnap) => {
          const entries = [];
          const activeEntries = [];
          
          let totalCredit = 0;
          let totalAdvance = 0;
          let totalCash = 0;
          
          ledgerSnap.forEach(l => {
            const lData = l.data();
            entries.push(lData);
            if (lData.status !== "closed") {
              activeEntries.push({ ...lData, customerName: cData.name });
              if (lData.paymentType === "credit") {
                totalCredit += (Number(lData.amount) || 0);
              } else if (lData.paymentType === "advance") {
                totalAdvance += (Number(lData.amount) || 0);
              } else if (lData.paymentType === "cash") {
                totalCash += (Number(lData.amount) || 0);
              }
            }
          });
          
          const breakdown = computeBillBreakdown(entries, `adminDashboard:${cDoc.id}`);
          
          customerStats[cDoc.id] = {
            name: cData.name,
            credit: totalCredit,
            advance: totalAdvance,
            cash: totalCash,
            outstanding: breakdown.netOutstanding > 0 ? breakdown.netOutstanding : 0
          };
          
          customerLedgers[cDoc.id] = activeEntries;
          
          updateDashboardDOM();

          if (customerSelect && customerSelect.value === cDoc.id) {
            customerSelect.dispatchEvent(new Event("change"));
          }
        });
      }
    });
  });
  
  // 2. Fetch Low Stock Alerts
  onSnapshot(collection(db, "inventory"), (snap) => {
    let lowStockCount = 0;
    snap.forEach(d => {
      if (d.data().stock <= 5) lowStockCount++;
    });
    document.getElementById("lowStockCount").innerText = lowStockCount;
  });

}