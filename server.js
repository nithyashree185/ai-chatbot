import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import Groq from "groq-sdk";
import connectDB from "./db.js";
import Chat from "./models/Chat.js";

dotenv.config();
connectDB();

const app = express();
app.use(cors());
app.use(express.json());

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

/* =========================
   TITLE GENERATOR
========================= */
async function generateChatTitle(messages) {
  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: `
Generate a short chat title.

Rules:
- Max 6 words
- No quotes
- No punctuation
- Must summarize topic
`
        },
        ...messages.slice(0, 6).map(m => ({
          role: m.role,
          content: m.content
        }))
      ]
    });

    return (
      completion.choices?.[0]?.message?.content?.trim() || "New Chat"
    );

  } catch (err) {
    console.log("Title error:", err.message);
    return "New Chat";
  }
}

/* =========================
   CHAT API (MAIN FIX HERE)
========================= */
app.post("/chat", async (req, res) => {
  try {

    let { message, chatId } = req.body;

    /* 🔥 FIX 1: sanitize bad values */
    if (!chatId || chatId === "undefined" || chatId === "null") {
      chatId = null;
    }

    let chat;

    /* 🔥 FIX 2: only search if valid chatId exists */
    if (chatId) {
      chat = await Chat.findById(chatId);
    }

    /* 🔥 FIX 3: create ONLY if not found */
    if (!chat) {
      chat = await Chat.create({
        title: "New Chat",
        messages: []
      });
    }

    /* Save user message */
    chat.messages.push({
      role: "user",
      content: message
    });

    /* =========================
       AI RESPONSE (GROQ)
    ========================= */
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: `
You are a helpful AI assistant.

Rules:
- clear responses
- no repetition
- structured answers
`
        },
        ...chat.messages.slice(-20).map(m => ({
          role: m.role,
          content: m.content
        }))
      ]
    });

    const aiReply = completion.choices?.[0]?.message?.content || "";

    /* Save AI message */
    chat.messages.push({
      role: "assistant",
      content: aiReply
    });

    await chat.save();

    /* =========================
       SMART TITLE UPDATE
    ========================= */
    if (chat.messages.length <= 2 || chat.title === "New Chat") {
      const title = await generateChatTitle(chat.messages);
      chat.title = title;
      await chat.save();
    }

    /* =========================
       RESPONSE (IMPORTANT)
    ========================= */
    res.json({
      reply: aiReply,
      chatId: chat._id   // 🔥 THIS IS CRITICAL
    });

  } catch (err) {
    console.log(err);
    res.status(500).json({
      error: err.message
    });
  }
});

/* =========================
   GET ALL CHATS
========================= */
app.get("/chats", async (req, res) => {
  try {
    const chats = await Chat.find().sort({ updatedAt: -1 });
    res.json(chats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* =========================
   DELETE CHAT
========================= */
app.delete("/chat/:id", async (req, res) => {
  try {
    await Chat.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* =========================
   SERVER START
========================= */
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
}); 