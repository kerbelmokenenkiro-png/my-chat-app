const firebaseConfig = {
  apiKey: "AIzaSyDThwZENeKK7m37VAYPRTs7T6aklVUYN0Q",
  authDomain: "my-chat-app-19035.firebaseapp.com",
  projectId: "my-chat-app-19035",
  storageBucket: "my-chat-app-19035.firebasestorage.app",
  messagingSenderId: "1018797143975",
  appId: "1:1018797143975:web:13325c0667ba592c96a882",
  measurementId: "G-R4NPX2WT3Z"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js?v=4").catch(() => {});
  });
}

// Screens
const authScreen = document.getElementById("auth-screen");
const verifyScreen = document.getElementById("verify-screen");
const mainScreen = document.getElementById("main-screen");
const chatScreen = document.getElementById("chat-screen");

// Auth elements
const nameEl = document.getElementById("name");
const phoneEl = document.getElementById("phone");
const emailEl = document.getElementById("email");
const passwordEl = document.getElementById("password");
const loginBtn = document.getElementById("login-btn");
const registerBtn = document.getElementById("register-btn");
const authMsg = document.getElementById("auth-msg");

// Verify elements
const verifyEmailText = document.getElementById("verify-email-text");
const verifyCheckBtn = document.getElementById("verify-check-btn");
const verifyResendBtn = document.getElementById("verify-resend-btn");
const verifyLogoutBtn = document.getElementById("verify-logout-btn");
const verifyMsg = document.getElementById("verify-msg");

// Main elements
const topAvatar = document.getElementById("top-avatar");
const userDisplayName = document.getElementById("user-display-name");
const logoutBtn = document.getElementById("logout-btn");

const tabBtnChats = document.getElementById("tab-btn-chats");
const tabBtnUsers = document.getElementById("tab-btn-users");
const tabBtnProfile = document.getElementById("tab-btn-profile");
const tabChats = document.getElementById("tab-chats");
const tabUsers = document.getElementById("tab-users");
const tabProfile = document.getElementById("tab-profile");

const chatListEl = document.getElementById("chat-list");
const searchUsersEl = document.getElementById("search-users");
const searchUsersBtn = document.getElementById("search-users-btn");
const userListEl = document.getElementById("user-list");

const profileAvatarWrap = document.getElementById("profile-avatar-wrap");
const profileImgInput = document.getElementById("profile-img-input");
const profileEmail = document.getElementById("profile-email");
const profileName = document.getElementById("profile-name");
const profilePhone = document.getElementById("profile-phone");
const saveProfileBtn = document.getElementById("save-profile-btn");
const profileMsg = document.getElementById("profile-msg");

// Chat elements
const backBtn = document.getElementById("back-btn");
const chatTitleAvatar = document.getElementById("chat-title-avatar");
const chatTitle = document.getElementById("chat-title");
const chatStatus = document.getElementById("chat-status");
const messagesEl = document.getElementById("messages");
const micBtn = document.getElementById("mic-btn");
const chatImgInput = document.getElementById("chat-img-input");
const msgInput = document.getElementById("msg-input");
const sendBtn = document.getElementById("send-btn");

const imgViewer = document.getElementById("img-viewer");
const viewerImg = document.getElementById("viewer-img");
const closeViewer = document.getElementById("close-viewer");

// State
let currentUserDoc = null;
let currentUserDocUnsub = null;
let userCache = {};
let chatUserUnsubs = {};
let unsubChats = null;
let unsubMessages = null;
let unsubActiveChatDoc = null;
let unsubActiveUserDoc = null;
let activeChat = null;
let typingTimeout = null;
let mediaRecorder = null;
let audioChunks = [];
let recordingStartTime = 0;
let recordingTimer = null;

// Helpers
function initialOf(name) {
  if (!name) return "?";
  return name.trim().charAt(0).toUpperCase();
}

function renderAvatarElement(el, userObj) {
  if (!el) return;
  if (userObj && userObj.photoURL) {
    el.innerHTML = `<img src="${userObj.photoURL}" alt="avatar" />`;
  } else {
    el.textContent = initialOf(userObj ? userObj.name : "?");
  }
}

function formatTime(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatLastSeen(ts) {
  if (!ts) return "ከቅርብ ጊዜ በፊት";
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "አሁን ነበር";
  if (mins < 60) return `ከ${mins} ደቂቃ በፊት`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `ከ${hrs} ሰዓት በፊት`;
  return new Date(ts).toLocaleDateString();
}

function makePrivateChatId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

function normalizePhone(raw) {
  let digits = (raw || "").replace(/\D/g, "");
  if (digits.startsWith("251") && digits.length === 12) {
    digits = "0" + digits.slice(3);
  } else if (digits.length === 9 && digits.startsWith("9")) {
    digits = "0" + digits;
  }
  if (/^0\d{9}$/.test(digits)) return digits;
  return "";
}

function showOnlyScreen(el) {
  authScreen.classList.add("hidden");
  verifyScreen.classList.add("hidden");
  mainScreen.classList.add("hidden");
  chatScreen.classList.add("hidden");
  el.classList.remove("hidden");
}

function showMainScreen() {
  showOnlyScreen(mainScreen);
  switchTab("chats");
}

function showChatScreen() {
  showOnlyScreen(chatScreen);
}

function switchTab(tab) {
  tabChats.classList.add("hidden");
  tabUsers.classList.add("hidden");
  tabProfile.classList.add("hidden");
  tabBtnChats.classList.remove("active");
  tabBtnUsers.classList.remove("active");
  tabBtnProfile.classList.remove("active");

  if (tab === "chats") {
    tabChats.classList.remove("hidden");
    tabBtnChats.classList.add("active");
  } else if (tab === "users") {
    tabUsers.classList.remove("hidden");
    tabBtnUsers.classList.add("active");
    if (!searchUsersEl.value.trim()) searchUser();
  } else {
    tabProfile.classList.remove("hidden");
    tabBtnProfile.classList.add("active");
  }
}

function unsubscribeAll() {
  if (unsubChats) { unsubChats(); unsubChats = null; }
  if (unsubMessages) { unsubMessages(); unsubMessages = null; }
  if (unsubActiveChatDoc) { unsubActiveChatDoc(); unsubActiveChatDoc = null; }
  if (unsubActiveUserDoc) { unsubActiveUserDoc(); unsubActiveUserDoc = null; }
  if (currentUserDocUnsub) { currentUserDocUnsub(); currentUserDocUnsub = null; }
  Object.values(chatUserUnsubs).forEach((fn) => fn());
  chatUserUnsubs = {};
}

// Image compression
function compressImage(file, maxSize, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > h && w > maxSize) {
          h = Math.round((h * maxSize) / w);
          w = maxSize;
        } else if (h >= w && h > maxSize) {
          w = Math.round((w * maxSize) / h);
          h = maxSize;
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// Ensure lookups exist for existing accounts
async function ensureLookups(user, data) {
  const uid = user.uid;
  const emailKey = "e_" + user.email.toLowerCase();
  try {
    const eSnap = await db.collection("lookups").doc(emailKey).get();
    if (!eSnap.exists) {
      await db.collection("lookups").doc(emailKey).set({ uid, type: "email" });
    }
    if (data.phone) {
      const norm = normalizePhone(data.phone);
      if (norm) {
        const pKey = "p_" + norm;
        const pSnap = await db.collection("lookups").doc(pKey).get();
        if (!pSnap.exists) {
          await db.collection("lookups").doc(pKey).set({ uid, type: "phone" });
        }
      }
    }
  } catch (e) {
    console.warn("ensureLookups:", e);
  }
}

// Enter main app after verified
async function enterMainApp(user) {
  unsubscribeAll();
  const userRef = db.collection("users").doc(user.uid);
  let snap = await userRef.get();

  if (!snap.exists) {
    const defaultName = user.email.split("@")[0];
    await userRef.set({
      uid: user.uid,
      name: defaultName,
      phone: "",
      email: user.email,
      photoURL: "",
      online: true,
      lastSeen: Date.now(),
      createdAt: Date.now()
    });
    snap = await userRef.get();
  } else {
    await userRef.update({ online: true, lastSeen: Date.now() }).catch(() => {});
  }

  currentUserDoc = snap.data();
  await ensureLookups(user, currentUserDoc);

  currentUserDocUnsub = userRef.onSnapshot((docSnap) => {
    if (!docSnap.exists) return;
    currentUserDoc = docSnap.data();
    userDisplayName.textContent = currentUserDoc.name || user.email;
    renderAvatarElement(topAvatar, currentUserDoc);
    renderAvatarElement(profileAvatarWrap, currentUserDoc);
    profileEmail.textContent = user.email;
    profileName.value = currentUserDoc.name || "";
    profilePhone.value = currentUserDoc.phone || "";
  });

  showMainScreen();
  listenChats();
}

// ===== AUTH =====
registerBtn.addEventListener("click", async () => {
  const name = nameEl.value.trim();
  const rawPhone = phoneEl.value.trim();
  const email = emailEl.value.trim().toLowerCase();
  const password = passwordEl.value.trim();
  authMsg.style.color = "#ff6b6b";
  authMsg.textContent = "";

  const normalizedPhone = normalizePhone(rawPhone);
  if (!name || !normalizedPhone || !email || password.length < 6) {
    authMsg.textContent = "ስም፣ ትክክለኛ ስልክ (09xxxxxxxx)፣ ኢሜይል እና ቢያንስ 6 ፊደል የይለፍ ቃል ሙላ";
    return;
  }

  const emailKey = "e_" + email;
  const phoneKey = "p_" + normalizedPhone;

  try {
    const pSnap = await db.collection("lookups").doc(phoneKey).get();
    if (pSnap.exists) {
      authMsg.textContent = "ይህ ስልክ ቁጥር አስቀድሞ ተመዝግቧል። ሌላ ቁጥር ይሞክሩ ወይም ይግቡ።";
      return;
    }
    const eSnap = await db.collection("lookups").doc(emailKey).get();
    if (eSnap.exists) {
      authMsg.textContent = "ይህ ኢሜይል አስቀድሞ ተመዝግቧል።";
      return;
    }

    const cred = await auth.createUserWithEmailAndPassword(email, password);
    const uid = cred.user.uid;

    await db.collection("users").doc(uid).set({
      uid,
      name,
      phone: normalizedPhone,
      email,
      photoURL: "",
      online: true,
      lastSeen: Date.now(),
      createdAt: Date.now()
    });

    await db.collection("lookups").doc(phoneKey).set({ uid, type: "phone" });
    await db.collection("lookups").doc(emailKey).set({ uid, type: "email" });

    await cred.user.sendEmailVerification();
    verifyMsg.style.color = "#4caf50";
    verifyMsg.textContent = "የማረጋገጫ ኢሜይል ተልኳል። ኢሜይልዎን ከፍተው ሊንኩን ተጭነው ያረጋግጡ።";
  } catch (e) {
    authMsg.textContent = e.message;
  }
});

loginBtn.addEventListener("click", async () => {
  const email = emailEl.value.trim().toLowerCase();
  const password = passwordEl.value.trim();
  authMsg.style.color = "#ff6b6b";
  authMsg.textContent = "";

  if (!email || !password) {
    authMsg.textContent = "ኢሜይልና የይለፍ ቃል ሙላ";
    return;
  }

  try {
    await auth.signInWithEmailAndPassword(email, password);
  } catch (e) {
    authMsg.textContent = e.message;
  }
});

logoutBtn.addEventListener("click", async () => {
  if (auth.currentUser) {
    try {
      await db.collection("users").doc(auth.currentUser.uid).update({
        online: false,
        lastSeen: Date.now()
      });
    } catch (e) {}
  }
  auth.signOut();
});

// ===== VERIFY =====
verifyResendBtn.addEventListener("click", async () => {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await user.sendEmailVerification();
    verifyMsg.style.color = "#4caf50";
    verifyMsg.textContent = "ኢሜይል እንደገና ተልኳል። Spam ፎልደርንም ይመልከቱ።";
  } catch (e) {
    verifyMsg.style.color = "#ff6b6b";
    verifyMsg.textContent = e.message;
  }
});

verifyCheckBtn.addEventListener("click", async () => {
  const user = auth.currentUser;
  if (!user) return;
  verifyMsg.style.color = "#2ea6ff";
  verifyMsg.textContent = "በመፈተሽ ላይ...";
  try {
    await user.reload();
    if (auth.currentUser && auth.currentUser.emailVerified) {
      verifyMsg.textContent = "";
      await enterMainApp(auth.currentUser);
    } else {
      verifyMsg.style.color = "#ff6b6b";
      verifyMsg.textContent = "ገና አልተረጋገጠም። ኢሜይልዎን ቼክ ያድርጉ።";
    }
  } catch (e) {
    verifyMsg.style.color = "#ff6b6b";
    verifyMsg.textContent = e.message;
  }
});

verifyLogoutBtn.addEventListener("click", () => auth.signOut());

// ===== AUTH STATE =====
auth.onAuthStateChanged(async (user) => {
  unsubscribeAll();
  if (!user) {
    currentUserDoc = null;
    userCache = {};
    activeChat = null;
    showOnlyScreen(authScreen);
    authMsg.textContent = "";
    return;
  }

  if (!user.emailVerified) {
    showOnlyScreen(verifyScreen);
    verifyEmailText.textContent = user.email;
    verifyMsg.textContent = "";
    return;
  }

  await enterMainApp(user);
});

document.addEventListener("visibilitychange", () => {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  if (document.visibilityState === "visible") {
    db.collection("users").doc(user.uid).update({ online: true }).catch(() => {});
  } else {
    db.collection("users").doc(user.uid).update({ online: false, lastSeen: Date.now() }).catch(() => {});
  }
});

window.addEventListener("beforeunload", () => {
  const user = auth.currentUser;
  if (user && user.emailVerified) {
    db.collection("users").doc(user.uid).update({ online: false, lastSeen: Date.now() }).catch(() => {});
  }
});

// ===== PROFILE =====
profileImgInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const user = auth.currentUser;
  if (!user) return;

  profileMsg.style.color = "#2ea6ff";
  profileMsg.textContent = "ፎቶ በመጨመቅ ላይ...";

  try {
    const base64 = await compressImage(file, 220, 0.7);
    await db.collection("users").doc(user.uid).update({ photoURL: base64 });
    profileMsg.style.color = "#4caf50";
    profileMsg.textContent = "ፕሮፋይል ፎቶ ተቀይሯል ✅";
  } catch (err) {
    profileMsg.style.color = "#ff6b6b";
    profileMsg.textContent = "ስህተት: " + err.message;
  }
  e.target.value = "";
});

saveProfileBtn.addEventListener("click", async () => {
  const user = auth.currentUser;
  if (!user) return;
  const newName = profileName.value.trim();
  const rawPhone = profilePhone.value.trim();
  const newPhone = normalizePhone(rawPhone);

  profileMsg.style.color = "#ff6b6b";
  profileMsg.textContent = "";

  if (!newName) {
    profileMsg.textContent = "ስም ማስገባት አለብህ";
    return;
  }
  if (rawPhone && !newPhone) {
    profileMsg.textContent = "ትክክለኛ የስልክ ቁጥር ያስገቡ (09xxxxxxxx)";
    return;
  }

  try {
    const oldPhone = currentUserDoc && currentUserDoc.phone ? normalizePhone(currentUserDoc.phone) : "";
    let newPhoneKey = "";
    if (newPhone) {
      newPhoneKey = "p_" + newPhone;
      const pSnap = await db.collection("lookups").doc(newPhoneKey).get();
      if (pSnap.exists && pSnap.data().uid !== user.uid) {
        profileMsg.textContent = "ይህ ስልክ ቁጥር በሌላ ሰው ተይዟል። ሌላ ቁጥር ይምረጡ።";
        return;
      }
    }

    await db.collection("users").doc(user.uid).update({
      name: newName,
      phone: newPhone
    });

    if (newPhone) {
      await db.collection("lookups").doc(newPhoneKey).set(
        { uid: user.uid, type: "phone" },
        { merge: true }
      );
    }

    if (oldPhone && oldPhone !== newPhone) {
      const oldKey = "p_" + oldPhone;
      const oldSnap = await db.collection("lookups").doc(oldKey).get();
      if (oldSnap.exists && oldSnap.data().uid === user.uid) {
        await db.collection("lookups").doc(oldKey).delete();
      }
    }

    profileMsg.style.color = "#4caf50";
    profileMsg.textContent = "ተቀምጧል ✅";
  } catch (e) {
    profileMsg.textContent = e.message;
  }
});

// ===== TABS =====
tabBtnChats.addEventListener("click", () => switchTab("chats"));
tabBtnUsers.addEventListener("click", () => switchTab("users"));
tabBtnProfile.addEventListener("click", () => switchTab("profile"));

// ===== SEARCH USER =====
let searchSeq = 0;

function renderUserItem(u) {
  userListEl.innerHTML = "";
  const item = document.createElement("div");
  item.className = "list-item";

  const av = document.createElement("div");
  av.className = "avatar";
  renderAvatarElement(av, u);

  const info = document.createElement("div");
  info.className = "info";
  const dot = u.online ? `<span class="online-dot"></span>` : `<span class="offline-dot"></span>`;
  info.innerHTML = `<div class="name">${u.name || "No Name"}</div>
                    <div class="sub">${dot}${u.online ? "Online" : (u.phone || u.email || "")}</div>`;

  item.appendChild(av);
  item.appendChild(info);
  item.addEventListener("click", () => openPrivateChat(u));
  userListEl.appendChild(item);
}

async function searchUser() {
  const raw = searchUsersEl.value.trim();
  const seq = ++searchSeq;
  userListEl.innerHTML = "";

  if (!raw) {
    userListEl.innerHTML = `<p class="hint">ሰው ለማግኘት የሱን ስልክ ቁጥር ወይም ኢሜይል ጻፍና “ፈልግ” ተጫን።</p>`;
    return;
  }

  let key = "";
  if (raw.includes("@")) {
    key = "e_" + raw.toLowerCase();
  } else {
    const norm = normalizePhone(raw);
    if (!norm) {
      userListEl.innerHTML = `<p class="hint">ትክክለኛ ስልክ ቁጥር ወይም ኢሜይል ያስገቡ</p>`;
      return;
    }
    key = "p_" + norm;
  }

  userListEl.innerHTML = `<p class="hint">በመፈለግ ላይ...</p>`;

  try {
    const lookupSnap = await db.collection("lookups").doc(key).get();
    if (seq !== searchSeq) return;

    if (!lookupSnap.exists) {
      userListEl.innerHTML = `<p class="hint">ማንም አልተገኘም</p>`;
      return;
    }

    const uid = lookupSnap.data().uid;
    if (uid === auth.currentUser.uid) {
      userListEl.innerHTML = `<p class="hint">ይህ የእርስዎ አካውንት ነው</p>`;
      return;
    }

    const userSnap = await db.collection("users").doc(uid).get();
    if (seq !== searchSeq) return;

    if (!userSnap.exists) {
      userListEl.innerHTML = `<p class="hint">ማንም አልተገኘም</p>`;
      return;
    }

    const u = userSnap.data();
    userCache[uid] = u;
    renderUserItem(u);
  } catch (e) {
    if (seq !== searchSeq) return;
    userListEl.innerHTML = `<p class="hint">ስህተት: ${e.message}</p>`;
  }
}

searchUsersBtn.addEventListener("click", searchUser);
searchUsersEl.addEventListener("keypress", (e) => {
  if (e.key === "Enter") searchUser();
});

// ===== CHAT LIST =====
let currentChatsCache = [];

function listenChats() {
  if (unsubChats) unsubChats();
  const user = auth.currentUser;
  if (!user) return;

  unsubChats = db.collection("chats")
    .where("participants", "array-contains", user.uid)
    .onSnapshot((snap) => {
      currentChatsCache = [];
      snap.forEach((doc) => currentChatsCache.push({ id: doc.id, ...doc.data() }));
      currentChatsCache.sort((a, b) => (b.lastMessageAt || 0) - (a.lastMessageAt || 0));
      renderChatListFromCurrent();
    }, (err) => {
      console.error("chats listen:", err);
      chatListEl.innerHTML = `<p class="hint">ስህተት: ${err.message}</p>`;
    });
}

function renderChatListFromCurrent() {
  chatListEl.innerHTML = "";

  if (currentChatsCache.length === 0) {
    chatListEl.innerHTML = `<p class="hint">ገና የግል ቻት የለም። ከ“ሰዎች” ትር በስልክ ወይም በኢሜይል ፈልገው ይጀምሩ።</p>`;
    return;
  }

  const myUid = auth.currentUser.uid;

  currentChatsCache.forEach((chat) => {
    const otherUid = chat.participants.find((id) => id !== myUid);
    if (!otherUid) return;

    const cached = userCache[otherUid];
    const otherUser = {
      uid: otherUid,
      name: (cached && cached.name) || (chat.names && chat.names[otherUid]) || "ተጠቃሚ",
      photoURL: (cached && cached.photoURL) || (chat.photos && chat.photos[otherUid]) || "",
      online: cached ? !!cached.online : false,
      lastSeen: cached ? cached.lastSeen : null
    };

    if (!chatUserUnsubs[otherUid]) {
      chatUserUnsubs[otherUid] = db.collection("users").doc(otherUid).onSnapshot((docSnap) => {
        if (docSnap.exists) {
          userCache[otherUid] = docSnap.data();
          if (activeChat && activeChat.type === "private" && activeChat.otherUser && activeChat.otherUser.uid === otherUid) {
            activeChat.otherUser = {
              ...activeChat.otherUser,
              ...userCache[otherUid],
              typing: activeChat.otherUser.typing
            };
            updateChatStatusUI(activeChat.otherUser);
          }
          renderChatListFromCurrent();
        }
      });
    }

    const item = document.createElement("div");
    item.className = "list-item";

    const av = document.createElement("div");
    av.className = "avatar";
    renderAvatarElement(av, otherUser);

    const info = document.createElement("div");
    info.className = "info";
    const dot = otherUser.online ? `<span class="online-dot"></span>` : `<span class="offline-dot"></span>`;
    info.innerHTML = `<div class="name">${otherUser.name}</div>
                      <div class="sub">${dot}${chat.lastMessage || ""}</div>`;

    const time = document.createElement("div");
    time.className = "time";
    time.textContent = formatTime(chat.lastMessageAt);

    item.appendChild(av);
    item.appendChild(info);
    item.appendChild(time);
    item.addEventListener("click", () => openPrivateChat(otherUser));
    chatListEl.appendChild(item);
  });
}

// ===== OPEN PRIVATE CHAT =====
function openPrivateChat(otherUser) {
  const myUid = auth.currentUser.uid;
  const chatId = makePrivateChatId(myUid, otherUser.uid);
  activeChat = { type: "private", chatId, otherUser };

  chatTitle.textContent = otherUser.name || "ቻት";
  renderAvatarElement(chatTitleAvatar, otherUser);
  updateChatStatusUI(otherUser);

  showChatScreen();
  loadPrivateMessages(chatId);
  listenActivePrivateChatDoc(chatId, otherUser.uid);

  if (unsubActiveUserDoc) unsubActiveUserDoc();
  unsubActiveUserDoc = db.collection("users").doc(otherUser.uid).onSnapshot((docSnap) => {
    if (!docSnap.exists || !activeChat || activeChat.type !== "private") return;
    const u = docSnap.data();
    userCache[otherUser.uid] = u;
    activeChat.otherUser = {
      ...activeChat.otherUser,
      ...u,
      typing: activeChat.otherUser ? activeChat.otherUser.typing : false
    };
    renderAvatarElement(chatTitleAvatar, activeChat.otherUser);
    chatTitle.textContent = activeChat.otherUser.name || "ቻት";
    updateChatStatusUI(activeChat.otherUser);
  });
}

function updateChatStatusUI(otherUser) {
  if (!chatStatus || !otherUser) {
    if (chatStatus) chatStatus.textContent = "";
    return;
  }
  if (otherUser.typing) {
    chatStatus.textContent = "እየጻፈ ነው...";
    chatStatus.style.color = "#2ea6ff";
  } else if (otherUser.online) {
    chatStatus.textContent = "🟢 Online";
    chatStatus.style.color = "#4caf50";
  } else {
    chatStatus.textContent = formatLastSeen(otherUser.lastSeen);
    chatStatus.style.color = "#a0a0a0";
  }
}

function listenActivePrivateChatDoc(chatId, otherUid) {
  if (unsubActiveChatDoc) unsubActiveChatDoc();
  unsubActiveChatDoc = db.collection("chats").doc(chatId).onSnapshot((docSnap) => {
    if (!activeChat || activeChat.type !== "private") return;
    let isTyping = false;
    if (docSnap.exists) {
      const data = docSnap.data();
      isTyping = !!(data.typing && data.typing[otherUid]);
    }
    const cached = userCache[otherUid] || {};
    activeChat.otherUser = { ...activeChat.otherUser, ...cached, typing: isTyping };
    updateChatStatusUI(activeChat.otherUser);
  });
}

backBtn.addEventListener("click", () => {
  if (typingTimeout) clearTimeout(typingTimeout);
  if (activeChat && activeChat.type === "private" && auth.currentUser) {
    db.collection("chats").doc(activeChat.chatId).update({
      [`typing.${auth.currentUser.uid}`]: false
    }).catch(() => {});
  }
  if (unsubMessages) { unsubMessages(); unsubMessages = null; }
  if (unsubActiveChatDoc) { unsubActiveChatDoc(); unsubActiveChatDoc = null; }
  if (unsubActiveUserDoc) { unsubActiveUserDoc(); unsubActiveUserDoc = null; }
  activeChat = null;
  showMainScreen();
});

// ===== MESSAGES =====
function loadPrivateMessages(chatId) {
  if (unsubMessages) unsubMessages();
  const myUid = auth.currentUser.uid;
  unsubMessages = db.collection("chats")
    .doc(chatId)
    .collection("messages")
    .orderBy("createdAt", "asc")
    .onSnapshot((snap) => {
      messagesEl.innerHTML = "";
      snap.forEach((doc) => {
        const data = doc.data();
        const isMine = data.senderUid === myUid;
        renderBubble(data, isMine, doc.ref);

        if (!isMine && !data.seen) {
          doc.ref.update({ seen: true }).catch(() => {});
        }
      });
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }, (err) => {
      console.error("messages:", err);
    });
}

function renderBubble(data, isMine, docRef) {
  const bubble = document.createElement("div");
  bubble.className = "bubble " + (isMine ? "mine" : "theirs");

  if (data.image) {
    const img = document.createElement("img");
    img.src = data.image;
    img.className = "chat-img";
    img.alt = "image";
    img.addEventListener("click", () => openImageViewer(data.image));
    bubble.appendChild(img);
  }

  if (data.audio) {
    const audio = document.createElement("audio");
    audio.controls = true;
    audio.src = data.audio;
    bubble.appendChild(audio);
  }

  if (data.text) {
    const textDiv = document.createElement("div");
    textDiv.className = "msg-text";
    textDiv.textContent = data.text;
    bubble.appendChild(textDiv);
  }

  const meta = document.createElement("div");
  meta.className = "meta";

  if (isMine && docRef) {
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "del-btn";
    delBtn.textContent = "🗑";
    delBtn.addEventListener("click", async () => {
      if (confirm("ይህን መልእክት ይሰረዝ?")) {
        try {
          await docRef.delete();
        } catch (e) {
          alert("ማሰረዝ አልተቻለም: " + e.message);
        }
      }
    });
    meta.appendChild(delBtn);

    const seenSpan = document.createElement("span");
    seenSpan.className = "seen-mark";
    seenSpan.textContent = data.seen ? "✓✓" : "✓";
    meta.appendChild(seenSpan);
  }

  const timeDiv = document.createElement("div");
  timeDiv.className = "time";
  timeDiv.textContent = formatTime(data.createdAt);
  meta.appendChild(timeDiv);

  bubble.appendChild(meta);
  messagesEl.appendChild(bubble);
}

// ===== IMAGE VIEWER =====
function openImageViewer(src) {
  viewerImg.src = src;
  imgViewer.classList.remove("hidden");
}
closeViewer.addEventListener("click", () => {
  imgViewer.classList.add("hidden");
  viewerImg.src = "";
});
imgViewer.addEventListener("click", (e) => {
  if (e.target === imgViewer) {
    imgViewer.classList.add("hidden");
    viewerImg.src = "";
  }
});

// ===== TYPING =====
msgInput.addEventListener("input", () => {
  if (!activeChat || activeChat.type !== "private" || !auth.currentUser) return;
  const myUid = auth.currentUser.uid;
  db.collection("chats").doc(activeChat.chatId).update({
    [`typing.${myUid}`]: true
  }).catch(() => {});

  if (typingTimeout) clearTimeout(typingTimeout);
  typingTimeout = setTimeout(() => {
    if (activeChat && activeChat.type === "private" && auth.currentUser) {
      db.collection("chats").doc(activeChat.chatId).update({
        [`typing.${auth.currentUser.uid}`]: false
      }).catch(() => {});
    }
  }, 1500);
});

// ===== SEND TEXT =====
async function sendMessage() {
  const text = msgInput.value.trim();
  if (!text) return;
  if (!activeChat || activeChat.type !== "private") {
    alert("እባክዎ መጀመሪያ ቻት ይክፈቱ");
    return;
  }
  const user = auth.currentUser;
  if (!user) return;

  msgInput.value = "";
  if (typingTimeout) clearTimeout(typingTimeout);
  db.collection("chats").doc(activeChat.chatId).update({
    [`typing.${user.uid}`]: false
  }).catch(() => {});

  await pushMessage({ text });
}

sendBtn.addEventListener("click", sendMessage);
msgInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") sendMessage();
});

// ===== SEND IMAGE =====
chatImgInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (!activeChat || activeChat.type !== "private") {
    alert("እባክዎ መጀመሪያ ቻት ይክፈቱ");
    e.target.value = "";
    return;
  }

  sendBtn.disabled = true;
  sendBtn.textContent = "...";
  try {
    const base64 = await compressImage(file, 550, 0.6);
    await pushMessage({ text: "", image: base64 });
  } catch (err) {
    alert("ምስል መላክ አልተቻለም: " + err.message);
  }
  sendBtn.disabled = false;
  sendBtn.textContent = "ላክ";
  e.target.value = "";
});

// ===== VOICE RECORDING =====
micBtn.addEventListener("click", async () => {
  if (mediaRecorder && mediaRecorder.state === "recording") {
    mediaRecorder.stop();
    return;
  }

  if (!activeChat || activeChat.type !== "private") {
    alert("እባክዎ መጀመሪያ ቻት ይክፈቱ");
    return;
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
    alert("ይህ አሳሽ ድምጽ መቅዳትን አይደግፍም።");
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioChunks = [];

    const candidateTypes = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4",
      "audio/ogg;codecs=opus"
    ];
    let supportedMime = "";
    for (const type of candidateTypes) {
      if (MediaRecorder.isTypeSupported(type)) {
        supportedMime = type;
        break;
      }
    }

    if (!supportedMime) {
      stream.getTracks().forEach((t) => t.stop());
      alert("የድምጽ ፎርማት አልተደገፈም።");
      return;
    }

    mediaRecorder = new MediaRecorder(stream, { mimeType: supportedMime });
    recordingStartTime = Date.now();

    mediaRecorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) audioChunks.push(ev.data);
    };

    mediaRecorder.onstop = async () => {
      clearTimeout(recordingTimer);
      micBtn.classList.remove("recording");
      micBtn.textContent = "🎤";
      stream.getTracks().forEach((t) => t.stop());

      const duration = Date.now() - recordingStartTime;
      if (duration < 800) return;

      try {
        const blob = new Blob(audioChunks, { type: supportedMime });
        const base64 = await blobToBase64(blob);
        await pushMessage({ text: "", audio: base64 });
      } catch (err) {
        alert("ድምጽ መላክ አልተቻለም: " + err.message);
      }
    };

    mediaRecorder.start(100);
    micBtn.classList.add("recording");
    micBtn.textContent = "⏹";

    recordingTimer = setTimeout(() => {
      if (mediaRecorder && mediaRecorder.state === "recording") {
        mediaRecorder.stop();
      }
    }, 15000);
  } catch (err) {
    alert("ማይክሮፎን ፈቃድ አልተሰጠም ወይም ስህተት: " + err.message);
  }
});

// ===== PUSH MESSAGE =====
async function pushMessage({ text, image, audio }) {
  const user = auth.currentUser;
  if (!user || !activeChat || activeChat.type !== "private") return;

  const senderName = (currentUserDoc && currentUserDoc.name) || user.email;
  const senderPhoto = (currentUserDoc && currentUserDoc.photoURL) || "";
  const createdAt = Date.now();

  try {
    const { chatId, otherUser } = activeChat;
    const myUid = user.uid;

    await db.collection("chats").doc(chatId).set({
      participants: [myUid, otherUser.uid],
      names: {
        [myUid]: senderName,
        [otherUser.uid]: otherUser.name || "ተጠቃሚ"
      },
      photos: {
        [myUid]: senderPhoto,
        [otherUser.uid]: otherUser.photoURL || ""
      },
      lastMessage: audio ? "🎤 ድምጽ" : image ? "📷 ምስል" : text,
      lastMessageAt: createdAt
    }, { merge: true });

    await db.collection("chats").doc(chatId).collection("messages").add({
      text: text || "",
      image: image || "",
      audio: audio || "",
      senderUid: myUid,
      senderName,
      senderPhoto,
      seen: false,
      createdAt
    });
  } catch (e) {
    alert("ስህተት: " + e.message);
  }
}

// ===== SCREEN HEIGHT =====
function updateAppHeight() {
  const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  document.documentElement.style.setProperty("--app-height", h + "px");
}
window.addEventListener("resize", updateAppHeight);
window.addEventListener("orientationchange", updateAppHeight);
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", updateAppHeight);
}
updateAppHeight();
