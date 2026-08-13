/* ============================================
   Lumen — AI Chat Assistant (JavaScript)
   ============================================ */

// --- 1. Grab the elements we need from the page ---
const chatEl        = document.getElementById("chat");
const chatEmptyEl   = document.getElementById("chatEmpty");
const questionInput = document.getElementById("questionInput");
const sendButton    = document.getElementById("sendButton");

// --- 2. State ---
let isLoading = false;

// --- 3. Helper: add a message bubble, return it so we can update it ---
function addMessage(text, sender) {
  // Remove the "empty" placeholder the first time a message is added
  if (chatEmptyEl) {
    chatEmptyEl.remove();
  }

  const bubble = document.createElement("div");
  bubble.classList.add("message");
  bubble.classList.add(sender === "user" ? "message--user" : "message--ai");
  bubble.textContent = text;

  chatEl.appendChild(bubble);
  chatEl.scrollTop = chatEl.scrollHeight; // auto-scroll to bottom
  return bubble;
}

// --- 4. Ask our backend (which calls the AI on the server) ---
async function getAIAnswer(question) {
  const response = await fetch("/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });

  if (!response.ok) {
    throw new Error("Server error: " + response.status);
  }

  const data = await response.json();
  if (data.error) {
    throw new Error(data.error);
  }
  return data.answer;
}

// --- 5. Handle sending a question ---
async function handleSend() {
  const question = questionInput.value.trim();
  if (!question || isLoading) {
    return; // ignore empty input / already waiting
  }

  // Show the user's question
  addMessage(question, "user");
  questionInput.value = "";

  // Lock the button while waiting
  isLoading = true;
  sendButton.disabled = true;

  // Show "Thinking..." in the answer box while waiting
  const answerBubble = addMessage("Thinking...", "ai");
  answerBubble.classList.add("message--thinking");

  try {
    const answer = await getAIAnswer(question);
    answerBubble.textContent = answer;
  } catch (error) {
    console.error(error);
    answerBubble.textContent = "Something went wrong, try again.";
  } finally {
    answerBubble.classList.remove("message--thinking");
    isLoading = false;
    sendButton.disabled = false;
  }
}

// --- 6. Wire up the events ---
sendButton.addEventListener("click", handleSend);

questionInput.addEventListener("keydown", function (event) {
  if (event.key === "Enter") {
    handleSend();
  }
});
