import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import {
  getFirestore, collection, addDoc, onSnapshot, doc,
  updateDoc, getDocs, query, where
} from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";
import {
  getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged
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

// State
let currentCustomerId = null;

// Sync customer record helper to ensure logged-in user always exists in 'customers' collection
async function syncCustomerRecord(user) {
  if (!user || !user.email) return;
  const customersRef = collection(db, "customers");
  
  // 1. Check by UID
  const qUid = query(customersRef, where("uid", "==", user.uid));
  const snapUid = await getDocs(qUid);
  if (!snapUid.empty) {
    const docToUpdate = snapUid.docs[0];
    const data = docToUpdate.data();
    if (data.email !== user.email) {
      await updateDoc(doc(db, "customers", docToUpdate.id), { email: user.email });
    }
    return docToUpdate.id;
  }
  
  // 2. Check by Email
  const qEmail = query(customersRef, where("email", "==", user.email));
  const snapEmail = await getDocs(qEmail);
  if (!snapEmail.empty) {
    const docToUpdate = snapEmail.docs[0];
    await updateDoc(doc(db, "customers", docToUpdate.id), {
      uid: user.uid,
      email: user.email
    });
    return docToUpdate.id;
  }
  
  // 3. Create new customer document if none exists
  const displayName = user.displayName || user.email.split("@")[0];
  const newDoc = await addDoc(customersRef, {
    name: displayName,
    email: user.email,
    phone: "",
    uid: user.uid
  });
  return newDoc.id;
}

// Routing logic
const path = window.location.pathname;
onAuthStateChanged(auth, async (user) => {
  if (user) {
    try {
      await syncCustomerRecord(user);
    } catch (err) {
      console.error("Error syncing customer record:", err);
    }
    if (path.includes("login.html") || path.includes("signup.html") || path.endsWith("/user/") || path.endsWith("/user/index.html")) {
      window.location.href = "dashboard.html";
    } else if (path.includes("dashboard.html")) {
      loadDashboard(user);
    }
  } else {
    if (path.includes("dashboard.html") || path.endsWith("/user/") || path.endsWith("/user/index.html")) {
      window.location.href = "login.html";
    }
  }
});

/* LOGIN */
window.userLogin = () => {
  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;
  if (!email || !password) return alert("Email and password are required.");
  
  signInWithEmailAndPassword(auth, email, password)
    .catch(err => alert(err.message));
};

/* SIGNUP */
window.userSignup = async () => {
  const name = document.getElementById("name").value.trim();
  const phone = document.getElementById("phone").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  if (!name) return alert("Name is required");
  if (!email || !password) return alert("Email and password are required for authentication.");

  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    
    // Check if customer exists by email or phone
    const customersRef = collection(db, "customers");
    let matchedDoc = null;
    
    // Query by email first
    let qEmail = query(customersRef, where("email", "==", email));
    let snapEmail = await getDocs(qEmail);
    if (!snapEmail.empty) {
      matchedDoc = snapEmail.docs[0];
    } else if (phone) {
      // Query by phone
      let qPhone = query(customersRef, where("phone", "==", phone));
      let snapPhone = await getDocs(qPhone);
      if (!snapPhone.empty) {
        matchedDoc = snapPhone.docs[0];
      }
    }

    if (matchedDoc) {
      // Link existing customer
      await updateDoc(doc(db, "customers", matchedDoc.id), {
        uid: user.uid,
        email: email, // update email in case it was linked by phone
        phone: phone || matchedDoc.data().phone
      });
    } else {
      // Create new customer
      await addDoc(customersRef, {
        name: name,
        email: email,
        phone: phone,
        uid: user.uid
      });
    }
    
    window.location.href = "dashboard.html";
  } catch (err) {
    alert(err.message);
  }
};

/* LOGOUT */
window.userLogout = () => {
  signOut(auth).catch(err => alert(err.message));
};

/* DASHBOARD LOGIC */
async function loadDashboard(user) {
  await syncCustomerRecord(user);
  // Find customer doc for this user
  const q = query(collection(db, "customers"), where("uid", "==", user.uid));
  const snap = await getDocs(q);
  
  if (snap.empty) {
    document.getElementById("welcomeText").innerText = "Customer record not found.";
    document.getElementById("ledgerTableBody").innerHTML = "<tr><td colspan='5'>No data available</td></tr>";
    return;
  }
  
  const customerDoc = snap.docs[0];
  currentCustomerId = customerDoc.id;
  const customerData = customerDoc.data();
  
  document.getElementById("welcomeText").innerText = "Welcome, " + customerData.name;
  
  // Listen to ledger
  const ledgerRef = collection(db, "customers", currentCustomerId, "ledger");
  onSnapshot(ledgerRef, ledgerSnap => {
    const entries = [];
    ledgerSnap.forEach(d => {
      const r = d.data();
      if (r.status !== "closed") {
        entries.push({ id: d.id, ...r });
      }
    });
    
    entries.sort((a, b) => {
      const aTime = a.date?.seconds ?? 0;
      const bTime = b.date?.seconds ?? 0;
      return bTime - aTime; // Newest first
    });
    
    renderLedger(entries);
    calculateBalances(entries);
  });
}

function renderLedger(entries) {
  const tbody = document.getElementById("ledgerTableBody");
  if (entries.length === 0) {
    tbody.innerHTML = "<tr><td colspan='5'>No transactions found.</td></tr>";
    return;
  }
  
  let html = "";
  entries.forEach(r => {
    const formattedDate = new Date(r.date.seconds * 1000).toLocaleDateString("en-GB");
    let badgeClass = "badge-cash";
    if (r.paymentType === "credit") badgeClass = "badge-credit";
    if (r.paymentType === "advance") badgeClass = "badge-advance";
    
    html += `
      <tr>
        <td>${formattedDate}</td>
        <td>${r.product}</td>
        <td>${r.qty || '-'}</td>
        <td>₹ ${r.amount}</td>
        <td><span class="badge ${badgeClass}">${r.paymentType.toUpperCase()}</span></td>
      </tr>
    `;
  });
  tbody.innerHTML = html;
}

function calculateBalances(entries) {
  // Sort oldest first for running balance walk
  const ascEntries = [...entries].sort((a, b) => {
    const aTime = a.date?.seconds ?? 0;
    const bTime = b.date?.seconds ?? 0;
    return aTime - bTime;
  });

  let runningBalance = 0;
  let lastSettlementIndex = -1;

  ascEntries.forEach((entry, index) => {
    const type = entry.paymentType;
    const amount = Number(entry.amount) || 0;
    if (type === "credit") runningBalance += amount;
    else if (type === "advance") runningBalance -= amount;

    if (runningBalance === 0) lastSettlementIndex = index;
  });

  const currentPeriod = lastSettlementIndex === -1
    ? ascEntries
    : ascEntries.slice(lastSettlementIndex + 1);

  let currentCharges = 0;
  let advanceApplied = 0;

  currentPeriod.forEach(entry => {
    const type = entry.paymentType;
    const amount = Number(entry.amount) || 0;
    if (type === "credit") currentCharges += amount;
    else if (type === "advance") advanceApplied += amount;
  });

  const netOutstanding = currentCharges - advanceApplied;
  
  const adjustedBill = netOutstanding > 0 ? netOutstanding : 0;
  const advanceBalance = netOutstanding < 0 ? Math.abs(netOutstanding) : 0;
  
  document.getElementById("netOutstanding").innerText = "₹ " + adjustedBill.toFixed(2);
  document.getElementById("advanceBalance").innerText = "₹ " + advanceBalance.toFixed(2);
}
