import Conversation from "@/interfaces/Conversation";
import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  messages: [],
  id: null,
} as Conversation;

const conversationSlice = createSlice({
  name: "chats",
  initialState: {
    value: initialState,
  },
  reducers: {
    updateConversation: (state, action) => {
      const conversation = action?.payload;
      const fetchedMessages = conversation.messages || [];
      const existingMessageIds = new Set(
        fetchedMessages
          .map((message: Conversation["messages"][number]) => message.id)
          .filter(
            (id: number | undefined): id is number => id != null
          )
      );
      const messagesReceivedDuringFetch =
        state.value.id === conversation.id
          ? (state.value.messages || []).filter(
              (message) =>
                message.id != null && !existingMessageIds.has(message.id)
            )
          : [];

      state.value = {
        ...conversation,
        messages: [...fetchedMessages, ...messagesReceivedDuringFetch],
      };
    },
    setMessage: (state, action) => {
      const message = action?.payload;
      if (
        state.value.id == null ||
        message?.conversationId == null ||
        message.conversationId !== state.value.id
      ) {
        return;
      }

      const messages = state.value.messages || [];
      if (
        message?.id != null &&
        messages.some((existingMessage) => existingMessage.id === message.id)
      ) {
        return;
      }
      state.value.messages = [...messages, message];
    },
    reset: (state) => {
      state.value = initialState;
    },
  },
});

export const { updateConversation, setMessage, reset } =
  conversationSlice.actions;

export default conversationSlice;
