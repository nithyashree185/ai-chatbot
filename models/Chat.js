import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({

    role: String,

    content: String

});

const chatSchema = new mongoose.Schema({

    title: {

        type: String,

        default: "New Chat"

    },

    messages: [messageSchema]

},
{
    timestamps: true
});

const Chat = mongoose.model("Chat", chatSchema);

export default Chat;