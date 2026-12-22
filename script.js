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

// Elements
const authScreen = document.getElementById("auth-screen");
const mainScreen = document.getElementById("main-screen");
const chatScreen = document.getElementById("chat-screen");

const nameEl = document.getElementById("name");
const phoneEl = document.getElementById("phone");
const emailEl = document.getElementById("email");
const passwordEl = document.getElementById("password");
const loginBtn = document.getElementById("login-btn");
const registerBtn = document.getElementById("register-btn");
const authMsg = document.getElementById("auth-msg");

const topAvatar = document.getElementById("top-avatar");
const userDisplayName = document.getElementById("user-display-name");
const logoutBtn = document.getElementById("logout-btn");

const tabBtnChats = document.getElementById("tab-btn-chats");
const tabBtnUsers = document.getElementById("tab-btn-users");
const tabBtnProfile = document.getElementById("tab-btn-profile");
const tabChats = document.getElementById("tab-chats");
const tabUsers = document.getElementById("tab-users");
const tabProfile = document.getElementById("tab-profile");

const openGlobalBtn = document.getElementById("open-global-btn");
const chatListEl = document.getElementById("chat-list");
const searchUsersEl = document.getElementById("search-users");
const userListEl = document.getElementById("user-list");

const profileAvatarWrap = document.getElementById("profile-avatar-wrap");
const profileImgInput = document.getElementById("profile-img-input");
const profileEmail = document.getElementById("profile-email");
const profileName = document.getElementById("profile-name");
const profilePhone = document.getElementById("profile-phone");
const saveProfileBtn = document.getElementById("save-profile-btn");
const profileMsg = document.getElementById("profile-msg");

const backBtn = document.getElementById("back-btn");
const chatTitleAvatar = document.getElementById("chat-title-avatar");
const chatTitle = document.getElementById("chat-title");
const messagesEl = document.getElementById("messages");
const imgBtn = document.getElementById("img-btn");
const chatImgInput = document.getElementById("chat-img-input");
const msgInput = document.getElementById("msg-input");
const sendBtn = document.getElementById("send-btn");

// State
let currentUserDoc = null;
let allUsers = [];
let unsubChats = null;
let unsubUsers = null;
let unsubMessages = null;
let activeChat = null;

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

function makePrivateChatId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

function unsubscribeAll() {
  if (unsubChats) { unsubChats(); unsubChats = null; }
  if (unsubUsers) { unsubUsers(); unsubUsers = null; }
  if (unsubMessages) { unsubMessages(); unsubMessages = null; }
}

function showMainScreen() {
  authScreen.classList.add("hidden");
  chatScreen.classList.add("hidden");
  mainScreen.classList.remove("hidden");
  switchTab("chats");
}

function showChatScreen() {
  mainScreen.classList.add("hidden");
  authScreen.classList.add("hidden");
  chatScreen.classList.remove("hidden");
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
  } else {
    tabProfile.classList.remove("hidden");
    tabBtnProfile.classList.add("active");
  }
}

// Image compression -> Base64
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

// Auth: Register
registerBtn.addEventListener("click", async () => {
  const name = nameEl.value.trim();
  const phone = phoneEl.value.trim();
  const email = emailEl.value.trim();
  const password = passwordEl.value.trim();
  authMsg.textContent = "";

  if (!name || !phone || !email || password.length < 6) {
    authMsg.textContent = "ስም፣ ስልክ፣ ኢሜይል እና ቢያንስ 6 ፊደል የይለፍ ቃል ሙላ";
    return;
  }

  try {
    const cred = await auth.createUserWithEmailAndPassword(email, password);
    await db.collection("users").doc(cred.user.uid).set({
      uid: cred.user.uid,
      name,
      phone,
      email,
      photoURL: "",
      createdAt: Date.now()
    });
  } catch (e) {
    authMsg.textContent = e.message;
  }
});

// Auth: Login
loginBtn.addEventListener("click", async () => {
  const email = emailEl.value.trim();
  const password = passwordEl.value.trim();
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

logoutBtn.addEventListener("click", () => auth.signOut());

// Auth state
auth.onAuthStateChanged(async (user) => {
  unsubscribeAll();
  if (user) {
    const userRef = db.collection("users").doc(user.uid);
    const snap = await userRef.get();
    if (!snap.exists) {
      const defaultName = user.email.split("@")[0];
      await userRef.set({
        uid: user.uid,
        name: defaultName,
        phone: "",
        email: user.email,
        photoURL: "",
        createdAt: Date.now()
      });
    }

    userRef.onSnapshot((docSnap) => {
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
    listenUsers();
  } else {
    currentUserDoc = null;
    allUsers = [];
    activeChat = null;
    authScreen.classList.remove("hidden");
    mainScreen.classList.add("hidden");
    chatScreen.classList.add("hidden");
    authMsg.textContent = "";
  }
});

// Profile image upload
profileImgInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const user = auth.currentUser;
  if (!user) return;

  profileMsg.style.color = "#2ea6ff";
  profileMsg.textContent = "ፎቶ በመጨመቅ ላይ...";

  try {
    const base64 = await compressImage(file, 220, 0.7);
    await db.collection("users").doc(user.uid).update({
      photoURL: base64
    });
    profileMsg.style.color = "#4caf50";
    profileMsg.textContent = "ፕሮፋይል ፎቶ ተቀይሯል ✅";
  } catch (err) {
    profileMsg.style.color = "#ff6b6b";
    profileMsg.textContent = "ስህተት: " + err.message;
  }
  e.target.value = "";
});

// Profile save
saveProfileBtn.addEventListener("click", async () => {
  const user = auth.currentUser;
  if (!user) return;
  const newName = profileName.value.trim();
  const newPhone = profilePhone.value.trim();
  profileMsg.style.color = "#ff6b6b";
  profileMsg.textContent = "";

  if (!newName) {
    profileMsg.textContent = "ስም ማስገባት አለብህ";
    return;
  }

  try {
    await db.collection("users").doc(user.uid).update({
      name: newName,
      phone: newPhone
    });
    profileMsg.style.color = "#4caf50";
    profileMsg.textContent = "ተቀምጧል ✅";
  } catch (e) {
    profileMsg.textContent = e.message;
  }
});

// Tabs
tabBtnChats.addEventListener("click", () => switchTab("chats"));
tabBtnUsers.addEventListener("click", () => switchTab("users"));
tabBtnProfile.addEventListener("click", () => switchTab("profile"));

// Users directory
function listenUsers() {
  if (unsubUsers) unsubUsers();
  unsubUsers = db.collection("users").onSnapshot((snap) => {
    allUsers = [];
    snap.forEach((doc) => {
      const data = doc.data();
      if (auth.currentUser && data.uid !== auth.currentUser.uid) {
        allUsers.push(data);
      }
    });
    renderUsers();
    renderChatListFromCurrent();
  });
}

function renderUsers() {
  const q = searchUsersEl.value.trim().toLowerCase();
  userListEl.innerHTML = "";

  const filtered = allUsers.filter((u) => {
    if (!q) return true;
    return (
      (u.name || "").toLowerCase().includes(q) ||
      (u.phone || "").toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q)
    );
  });

  if (filtered.length === 0) {
    userListEl.innerHTML = `<p style="color:#a0a0a0;text-align:center;padding:20px;">ማንም አልተገኘም</p>`;
    return;
  }

  filtered.forEach((u) => {
    const item = document.createElement("div");
    item.className = "list-item";

    const av = document.createElement("div");
    av.className = "avatar";
    renderAvatarElement(av, u);

    const info = document.createElement("div");
    info.className = "info";
    info.innerHTML = `<div class="name">${u.name || "No Name"}</div>
                      <div class="sub">${u.phone || u.email}</div>`;

    item.appendChild(av);
    item.appendChild(info);

    item.addEventListener("click", () => openPrivateChat(u));

    userListEl.appendChild(item);
  });
}

searchUsersEl.addEventListener("input", renderUsers);

// Chats list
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
    });
}

function renderChatListFromCurrent() {
  chatListEl.innerHTML = "";
  if (currentChatsCache.length === 0) {
    chatListEl.innerHTML = `<p style="color:#a0a0a0;text-align:center;padding:16px;">ገና የግል ቻት የለም። ከ“ሰዎች” ትር ሰው ምረጥ።</p>`;
    return;
  }

  const myUid = auth.currentUser.uid;

  currentChatsCache.forEach((chat) => {
    const otherUid = chat.participants.find((id) => id !== myUid);
    const knownUser = allUsers.find((u) => u.uid === otherUid);
    const otherUser = {
      uid: otherUid,
      name: (knownUser && knownUser.name) || (chat.names && chat.names[otherUid]) || "ተጠቃሚ",
      photoURL: (knownUser && knownUser.photoURL) || (chat.photos && chat.photos[otherUid]) || ""
    };

    const item = document.createElement("div");
    item.className = "list-item";

    const av = document.createElement("div");
    av.className = "avatar";
    renderAvatarElement(av, otherUser);

    const info = document.createElement("div");
    info.className = "info";
    info.innerHTML = `<div class="name">${otherUser.name}</div>
                      <div class="sub">${chat.lastMessage || ""}</div>`;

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

// Open chats
openGlobalBtn.addEventListener("click", () => {
  activeChat = { type: "global" };
  chatTitle.textContent = "🌍 የጋራ ቻት";
  renderAvatarElement(chatTitleAvatar, { name: "G" });
  showChatScreen();
  loadGlobalMessages();
});

function openPrivateChat(otherUser) {
  const myUid = auth.currentUser.uid;
  const chatId = makePrivateChatId(myUid, otherUser.uid);
  activeChat = { type: "private", chatId, otherUser };
  chatTitle.textContent = otherUser.name || "ቻት";
  renderAvatarElement(chatTitleAvatar, otherUser);
  showChatScreen();
  loadPrivateMessages(chatId);
}

backBtn.addEventListener("click", () => {
  if (unsubMessages) { unsubMessages(); unsubMessages = null; }
  activeChat = null;
  showMainScreen();
});

// Messages
function loadGlobalMessages() {
  if (unsubMessages) unsubMessages();
  unsubMessages = db.collection("globalMessages")
    .orderBy("createdAt", "asc")
    .onSnapshot((snap) => {
      messagesEl.innerHTML = "";
      snap.forEach((doc) => {
        const data = doc.data();
        const isMine = data.uid === auth.currentUser.uid;
        renderBubble(data, isMine, doc.ref);
      });
      messagesEl.scrollTop = messagesEl.scrollHeight;
    });
}

function loadPrivateMessages(chatId) {
  if (unsubMessages) unsubMessages();
  unsubMessages = db.collection("chats")
    .doc(chatId)
    .collection("messages")
    .orderBy("createdAt", "asc")
    .onSnapshot((snap) => {
      messagesEl.innerHTML = "";
      snap.forEach((doc) => {
        const data = doc.data();
        const isMine = data.senderUid === auth.currentUser.uid;
        renderBubble(data, isMine, doc.ref);
      });
      messagesEl.scrollTop = messagesEl.scrollHeight;
    });
}

function renderBubble(data, isMine, docRef) {
  const bubble = document.createElement("div");
  bubble.className = "bubble " + (isMine ? "mine" : "theirs");

  if (!isMine && data.senderName) {
    const senderDiv = document.createElement("div");
    senderDiv.className = "sender";
    senderDiv.textContent = data.senderName;
    bubble.appendChild(senderDiv);
  }

  if (data.image) {
    const img = document.createElement("img");
    img.src = data.image;
    img.className = "chat-img";
    img.alt = "image";
    bubble.appendChild(img);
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
    delBtn.className = "del-btn";
    delBtn.textContent = "🗑";
    delBtn.title = "ሰርዝ";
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
  }

  const timeDiv = document.createElement("div");
  timeDiv.className = "time";
  timeDiv.textContent = formatTime(data.createdAt);
  meta.appendChild(timeDiv);

  bubble.appendChild(meta);
  messagesEl.appendChild(bubble);
}

// Send text
async function sendMessage() {
  const text = msgInput.value.trim();
  if (!text || !activeChat) return;
  const user = auth.currentUser;
  if (!user) return;

  msgInput.value = "";
  await pushMessage({ text });
}

// Send image
imgBtn.addEventListener("click", () => chatImgInput.click());

chatImgInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file || !activeChat) return;

  const sendBtnEl = sendBtn;
  sendBtnEl.disabled = true;
  sendBtnEl.textContent = "...";

  try {
    const base64 = await compressImage(file, 550, 0.6);
    await pushMessage({ text: "", image: base64 });
  } catch (err) {
    alert("ምስል መላክ አልተቻለም: " + err.message);
  }

  sendBtnEl.disabled = false;
  sendBtnEl.textContent = "ላክ";
  e.target.value = "";
});

async function pushMessage({ text, image }) {
  const user = auth.currentUser;
  if (!user || !activeChat) return;

  const senderName = (currentUserDoc && currentUserDoc.name) || user.email;
  const senderPhoto = (currentUserDoc && currentUserDoc.photoURL) || "";
  const createdAt = Date.now();

  try {
    if (activeChat.type === "global") {
      await db.collection("globalMessages").add({
        text: text || "",
        image: image || "",
        uid: user.uid,
        senderName,
        senderPhoto,
        createdAt
      });
    } else if (activeChat.type === "private") {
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
        lastMessage: image ? "📷 ምስል" : text,
        lastMessageAt: createdAt
      }, { merge: true });

      await db.collection("chats").doc(chatId).collection("messages").add({
        text: text || "",
        image: image || "",
        senderUid: myUid,
        senderName,
        senderPhoto,
        createdAt
      });
    }
  } catch (e) {
    alert("ስህተት: " + e.message);
  }
}

sendBtn.addEventListener("click", sendMessage);
msgInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") sendMessage();
});

// Fix screen height for mobile keyboard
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
