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

// ኤለመንቶች
const authScreen = document.getElementById("auth-screen");
const chatScreen = document.getElementById("chat-screen");
const emailEl = document.getElementById("email");
const passwordEl = document.getElementById("password");
const loginBtn = document.getElementById("login-btn");
const registerBtn = document.getElementById("register-btn");
const authMsg = document.getElementById("auth-msg");
const userEmailEl = document.getElementById("user-email");
const logoutBtn = document.getElementById("logout-btn");
const msgInput = document.getElementById("msg-input");
const sendBtn = document.getElementById("send-btn");
const messagesEl = document.getElementById("messages");

let unsubscribeMessages = null;

// አዲስ አካውንት መክፈት
registerBtn.addEventListener("click", async () => {
  const email = emailEl.value.trim();
  const password = passwordEl.value.trim();
  authMsg.textContent = "";
  
  if (!email || password.length < 6) {
    authMsg.textContent = "ኢሜይል እና ቢያንስ 6 ፊደል የይለፍ ቃል ሙላ";
    return;
  }
  try {
    await auth.createUserWithEmailAndPassword(email, password);
  } catch (e) {
    authMsg.textContent = e.message;
  }
});

// መግባት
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

// መውጣት
logoutBtn.addEventListener("click", () => {
  auth.signOut();
});

// የመግቢያ ሁኔታ መከታተል
auth.onAuthStateChanged((user) => {
  if (user) {
    authScreen.classList.add("hidden");
    chatScreen.classList.remove("hidden");
    userEmailEl.textContent = user.email;
    authMsg.textContent = "";
    loadMessages();
  } else {
    chatScreen.classList.add("hidden");
    authScreen.classList.remove("hidden");
    messagesEl.innerHTML = "";
    if (unsubscribeMessages) {
      unsubscribeMessages();
      unsubscribeMessages = null;
    }
  }
});

// መልእክት መላክ
async function sendMessage() {
  const text = msgInput.value.trim();
  if (!text) return;
  const user = auth.currentUser;
  if (!user) return;
  
  msgInput.value = "";
  try {
    await db.collection("messages").add({
      text: text,
      sender: user.email,
      uid: user.uid,
      createdAt: Date.now()
    });
  } catch (e) {
    alert("መልእክት አልተላከም: " + e.message);
  }
}

sendBtn.addEventListener("click", sendMessage);
msgInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") sendMessage();
});

// መልእክቶችን በቀጥታ ማሳየት
function loadMessages() {
  if (unsubscribeMessages) unsubscribeMessages();
  
  unsubscribeMessages = db.collection("messages")
    .orderBy("createdAt", "asc")
    .onSnapshot((snapshot) => {
      messagesEl.innerHTML = "";
      snapshot.forEach((doc) => {
        const data = doc.data();
        const bubble = document.createElement("div");
        const isMine = data.uid === auth.currentUser.uid;
        bubble.className = "bubble " + (isMine ? "mine" : "theirs");
        
        const senderDiv = document.createElement("div");
        senderDiv.className = "sender";
        senderDiv.textContent = data.sender;
        
        const textNode = document.createTextNode(data.text);
        
        bubble.appendChild(senderDiv);
        bubble.appendChild(textNode);
        messagesEl.appendChild(bubble);
      });
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }, (error) => {
      console.error("Firestore error:", error);
    });
}