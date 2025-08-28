// ====== KONFIGURACJA FIREBASE ======
const firebaseConfig = {
  apiKey: "AIzaSyCtl8mkffTULdBIb_gIqhBaUqr71OW-W1I",
  authDomain: "bukmacher-18072.firebaseapp.com",
  projectId: "bukmacher-18072",
  storageBucket: "bukmacher-18072.firebasestorage.app",
  messagingSenderId: "895230081239",
  appId: "1:895230081239:web:6f2c4487fd2f2fae3fd892",
  measurementId: "G-6MF66J9CW3"
};
const ADMIN_EMAILS = ["simonex@o2.pl"];
const STARTING_BALANCE = 1000;

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, updateDoc, collection, addDoc, query, onSnapshot, orderBy, runTransaction, where, getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth();
const db = getFirestore();

// ====== ELEMENTY DOM ======
const loginBtn = document.getElementById("login");
const signupBtn = document.getElementById("signup");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const authMsg = document.getElementById("auth-msg");

const authedDiv = document.getElementById("authed");
const authDiv = document.getElementById("auth");
const userEmailSpan = document.getElementById("user-email");
const userUidSpan = document.getElementById("user-uid");
const balanceSpan = document.getElementById("balance");
const exposureSpan = document.getElementById("exposure");
const leaderboardBody = document.getElementById("leaderboard");
const betEventSelect = document.getElementById("bet-event");
const betSelectionsDiv = document.getElementById("bet-selections");
const betStakeInput = document.getElementById("bet-stake");
const placeBetBtn = document.getElementById("place-bet");
const placeMsg = document.getElementById("place-msg");
const eventsListDiv = document.getElementById("events-list");
const myBetsBody = document.getElementById("my-bets");
const evNameInput = document.getElementById("ev-name");
const evTimeInput = document.getElementById("ev-time");
const evAInput = document.getElementById("ev-a");
const evAOddsInput = document.getElementById("ev-a-odds");
const evBInput = document.getElementById("ev-b");
const evBOddsInput = document.getElementById("ev-b-odds");
const evDrawInput = document.getElementById("ev-draw");
const evDrawOddsInput = document.getElementById("ev-draw-odds");
const createEventBtn = document.getElementById("create-event");
const createMsg = document.getElementById("create-msg");
const settleEventSelect = document.getElementById("settle-event");
const settleResultSelect = document.getElementById("settle-result");
const settleBtn = document.getElementById("settle-btn");
const settleMsg = document.getElementById("settle-msg");
const editUserIdInput = document.getElementById("edit-user-id");
const editBalanceInput = document.getElementById("edit-balance");
const updateBalanceBtn = document.getElementById("update-balance");
const updateBalanceMsg = document.getElementById("update-balance-msg");
const logoutBtn = document.getElementById("logout");
const headerUserBadge = document.getElementById("header-user");
const adminPanel = document.getElementById("admin-panel");

// ====== LOGOWANIE ======
signupBtn.onclick = async () => {
  try {
    const userCred = await createUserWithEmailAndPassword(auth, emailInput.value, passwordInput.value);
    await setDoc(doc(db,"users",userCred.user.uid), {email:emailInput.value,balance:STARTING_BALANCE});
    authMsg.textContent="Zarejestrowano pomyślnie!";
  } catch(e){
    if (e.code === "auth/email-already-in-use") authMsg.textContent = "Ten email jest już zarejestrowany.";
    else if (e.code === "auth/invalid-email") authMsg.textContent = "Nieprawidłowy adres email.";
    else if (e.code === "auth/weak-password") authMsg.textContent = "Hasło musi mieć co najmniej 6 znaków.";
    else authMsg.textContent = "Błąd podczas rejestracji.";
  }
};

loginBtn.onclick = async () => {
  try {
    await signInWithEmailAndPassword(auth,emailInput.value,passwordInput.value);
  } catch(e){
    if (["auth/invalid-credential","auth/wrong-password","auth/user-not-found"].includes(e.code)) {
      authMsg.textContent = "Błędny email lub hasło.";
    } else authMsg.textContent = "Błąd podczas logowania.";
  }
};

logoutBtn.onclick = async () => await signOut(auth);

// ====== OBSŁUGA ZMIANY STANU ======
let currentUser = null;
onAuthStateChanged(auth,user=>{
  if(user){
    currentUser=user;
    authedDiv.classList.remove("hidden");
    authDiv.classList.add("hidden");
    logoutBtn.classList.remove("hidden");
    headerUserBadge.textContent=user.email;
    if(ADMIN_EMAILS.includes(user.email)) adminPanel.classList.remove("hidden");
    loadUserData(user.uid);
    listenLeaderboard();
    listenEvents();
    listenMyBets(user.uid);
  } else {
    currentUser=null;
    authedDiv.classList.add("hidden");
    authDiv.classList.remove("hidden");
    logoutBtn.classList.add("hidden");
    headerUserBadge.textContent="—";
    adminPanel.classList.add("hidden");
  }
});

// ====== ŁADOWANIE DANYCH UŻYTKOWNIKA ======
async function loadUserData(uid){
  const userRef = doc(db,"users",uid);
  const userSnap = await getDoc(userRef);
  if(userSnap.exists()){
    const data=userSnap.data();
    userEmailSpan.textContent=data.email||"—";
    userUidSpan.textContent=uid;
    balanceSpan.textContent=data.balance||0;
  }
}

// ====== OBSŁUGA LEADERBOARD ======
function listenLeaderboard() {
  const usersCol = collection(db, "users");
  const q = query(usersCol, orderBy("balance", "desc"));
  onSnapshot(q, (snapshot) => {
    leaderboardBody.innerHTML = "";
    snapshot.docs.forEach(docSnap => {
      const data = docSnap.data();
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${data.email || docSnap.id}</td><td class="right">${data.balance || 0}</td>`;
      leaderboardBody.appendChild(tr);
    });
  });
}

// ====== OBSŁUGA WYDARZEŃ ======
function listenEvents() {
  const eventsCol = collection(db, "events");
  onSnapshot(eventsCol, (snapshot) => {
    betEventSelect.innerHTML = "";
    settleEventSelect.innerHTML = "";
    eventsListDiv.innerHTML = "";
    snapshot.docs.forEach(docSnap => {
      const data = docSnap.data();
      if (data.settled) return;
      const opt1 = document.createElement("option");
      opt1.value = docSnap.id;
      opt1.textContent = data.name;
      betEventSelect.appendChild(opt1);
      const opt2 = document.createElement("option");
      opt2.value = docSnap.id;
      opt2.textContent = data.name;
      settleEventSelect.appendChild(opt2);
      eventsListDiv.innerHTML += `<div class="event-card"><b>${data.name}</b> - ${data.time}</div>`;
    });
    loadSelections();
  });
}

// ====== ŁADOWANIE OPCJI ZAKŁADÓW ======
function loadSelections() {
  betSelectionsDiv.innerHTML = "";
  const selectedEventId = betEventSelect.value;
  if (!selectedEventId) return;
  getDoc(doc(db, "events", selectedEventId)).then(docSnap => {
    if (docSnap.exists()) {
      const data = docSnap.data();
      ["A","B","draw"].forEach(k=>{
        if(data[k]&&data[k+"Odds"]){
          const div=document.createElement("div");
          div.innerHTML=`<input type="radio" name="sel" value="${k}"> ${data[k]} (${data[k+"Odds"]})`;
          betSelectionsDiv.appendChild(div);
        }
      });
    }
  });
}
betEventSelect.onchange = loadSelections;

// ====== POSTAWIENIE ZAKŁADU ======
placeBetBtn.onclick=async()=>{
  if(!currentUser){placeMsg.textContent="Musisz być zalogowany";return;}
  const eventId=betEventSelect.value;
  const sel=document.querySelector("input[name='sel']:checked");
  const stake=Number(betStakeInput.value);
  if(!eventId||!sel||!stake){placeMsg.textContent="Wybierz wydarzenie, typ i stawkę";return;}
  const userRef=doc(db,"users",currentUser.uid);
  try{
    await runTransaction(db,async(t)=>{
      const uSnap=await t.get(userRef);
      if(!uSnap.exists()) throw "Brak użytkownika";
      const bal=uSnap.data().balance||0;
      if(bal<stake) throw "Za mało środków";
      t.update(userRef,{balance:bal-stake});
      const evSnap = await getDoc(doc(db,"events",eventId));
      t.set(doc(collection(userRef,"bets")),{
        eventId:eventId,
        eventName: evSnap.data().name,
        selection:sel.value,
        stake:stake,
        status:"pending",
        odds: evSnap.data()[sel.value+"Odds"]
      });
    });
    placeMsg.textContent="Zakład postawiony!";
    betStakeInput.value="";
  }catch(e){placeMsg.textContent="Błąd: "+e;}
};

// ====== TWOJE ZAKŁADY ======
function listenMyBets(uid){
  const betsCol=collection(db,"users",uid,"bets");
  onSnapshot(betsCol,(snapshot)=>{
    myBetsBody.innerHTML="";
    snapshot.docs.forEach(docSnap=>{
      const d=docSnap.data();
      const tr=document.createElement("tr");
      let ret="—";
      let statusDisplay="W zakładach";
      if(d.status==="won"){ret=(d.stake*d.odds).toFixed(2); statusDisplay="Wygrany";}
      if(d.status==="lost"){ret="0.00"; statusDisplay="Przegrany";}
      tr.innerHTML=`<td>${d.eventName||d.eventId}</td><td>${d.selection}</td><td>${d.odds}</td><td>${d.stake}</td><td>${statusDisplay}</td><td>${ret}</td>`;
      myBetsBody.appendChild(tr);
    });
  });
}

// ====== ADMIN: TWORZENIE WYDARZENIA ======
createEventBtn.onclick=async()=>{
  const data={name:evNameInput.value,time:evTimeInput.value,A:evAInput.value,B:evBInput.value,draw:evDrawInput.value,
    AOdds:Number(evAOddsInput.value),BOdds:Number(evBOddsInput.value),drawOdds:Number(evDrawOddsInput.value),settled:false};
  await addDoc(collection(db,"events"),data);
  createMsg.textContent="Dodano wydarzenie!";
};

// ====== ADMIN: ROZLICZANIE ======
settleBtn.onclick=async()=>{
  const eventId=settleEventSelect.value;
  const result=settleResultSelect.value;
  if(!eventId||!result){settleMsg.textContent="Wybierz wydarzenie i wynik";return;}
  const eventRef=doc(db,"events",eventId);
  await updateDoc(eventRef,{settled:true,result:result});
  const users=await getDocs(collection(db,"users"));
  for(const u of users.docs){
    const bets=await getDocs(collection(db,"users",u.id,"bets"));
    for(const b of bets.docs){
      const bet=b.data();
      if(bet.eventId!==eventId||bet.status!=="pending") continue;
      let status="lost"; let win=0;
      if(bet.selection===result){status="won";win=Number((bet.stake*bet.odds).toFixed(2));}
      await updateDoc(b.ref,{status:status});
      if(win>0) await updateDoc(doc(db,"users",u.id),{balance:(u.data().balance||0)+win});
    }
  }
  settleMsg.textContent="Rozliczono!";
};

// ====== ADMIN: EDYCJA SALDA ======
updateBalanceBtn.onclick=async()=>{
  const id=editUserIdInput.value.trim();
  const newBal=Number(editBalanceInput.value);
  if(!id||isNaN(newBal)){updateBalanceMsg.textContent="Podaj dane";return;}
  let uid=id;
  if(id.includes("@")){
    const q=query(collection(db,"users"),where("email","==",id));
    const snap=await getDocs(q);
    if(snap.empty){updateBalanceMsg.textContent="Nie znaleziono usera";return;}
    uid=snap.docs[0].id;
  }
  await updateDoc(doc(db,"users",uid),{balance:newBal});
  updateBalanceMsg.textContent="Zmieniono!";
};
