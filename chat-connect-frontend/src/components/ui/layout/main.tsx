import ChatList from "@/pages/Chats/ChatList";
import { ResizableHandle, ResizablePanelGroup } from "../common/resizable";
import Sidebar from "./sidebar";
import ChatRoom from "./chatRoom";
import ChatWindow from "@/pages/Chats/ChatWindow";
import { useCallback, useEffect, useRef } from "react";
import axiosInstance from "@/connections/axiosInstance";
import { isAxiosError } from "axios";
import { useToast } from "../common/use-toast";
import { useDispatch, useSelector } from "react-redux";
import { setConnectionStatus } from "@/store/connectionStatusSlice";
import { CiLogout } from "react-icons/ci";
import {
  disconnectStompClient,
  getStompClient,
  initializeStompClient,
  setStompAuthToken,
  subscribeToPublicTopic,
} from "@/connections/stompClient";
import {
  joinChat,
  leaveChat,
  setFetchedChats,
  setSelectedChat,
} from "@/store/chatsSlice";
import { Chat as ChatInterface } from "@/interfaces/Chat";
import Message, { MessageStatus } from "@/interfaces/Message";
import { updateConversation, setMessage } from "@/store/conversationSlice";
import { AppDispatch, RootState } from "@/store";
import { Button } from "../common/button";

type PersistedMessage = Omit<Message, "sentAt" | "conversationId"> & {
  sentAt?: Date | string | null;
  conversationId?: unknown;
};

interface ConversationMessagesResponse {
  conversationId: number;
  messages: unknown[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isChat(value: unknown): value is ChatInterface {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    typeof value.phoneNumber === "string"
  );
}

function isPersistedMessage(value: unknown): value is PersistedMessage {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === "number" &&
    typeof value.messageText === "string" &&
    typeof value.fromNumber === "string" &&
    Object.values(MessageStatus).some((status) => status === value.status) &&
    (value.sentAt === undefined ||
      value.sentAt === null ||
      value.sentAt instanceof Date ||
      typeof value.sentAt === "string")
  );
}

function isConversationMessagesResponse(
  value: unknown
): value is ConversationMessagesResponse {
  return (
    isRecord(value) &&
    typeof value.conversationId === "number" &&
    Array.isArray(value.messages)
  );
}

function getErrorMessage(error: unknown, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    const message = error.response?.data?.message;
    if (message) return message;
  }
  return error instanceof Error ? error.message : fallback;
}

function toChat(value: Record<string, unknown>): ChatInterface | null {
  if (typeof value.id !== "number" || typeof value.phoneNumber !== "string") {
    return null;
  }

  return {
    id: value.id,
    phoneNumber: value.phoneNumber,
    name: typeof value.name === "string" ? value.name : undefined,
    lastMessage:
      typeof value.lastMessage === "string" ? value.lastMessage : undefined,
    lastMessageTime:
      typeof value.lastMessageTime === "string"
        ? value.lastMessageTime
        : undefined,
    profilePhoto:
      typeof value.profilePhoto === "string" ? value.profilePhoto : undefined,
  };
}

function Main() {
  const chats = useSelector((state: RootState) => state.chats.value);
  const connectionStatus = useSelector(
    (state: RootState) => state.connectionStatus.value
  );
  const conversation = useSelector((state: RootState) => state.conversation.value);
  const user = useSelector((state: RootState) => state.user.value);
  const { toast } = useToast();
  const dispatch = useDispatch<AppDispatch>();
  const selectedChat = chats.find((chat) => chat.selected);
  const activeConversationId = useRef(conversation.id);
  const isLoadingConversation = useRef(false);
  const pendingIncomingMessages = useRef<Message[]>([]);
  activeConversationId.current = conversation.id;

  const handleChatSelection = useCallback(
    (chat: ChatInterface) => {
      dispatch(setSelectedChat(chat));
    },
    [dispatch]
  );

  const onMessageReceived = useCallback(
    (payload: { body: string }) => {
      let event: Record<string, unknown>;
      try {
        const parsed: unknown = JSON.parse(payload.body);
        if (!isRecord(parsed)) {
          throw new Error("Chat server sent an invalid event.");
        }
        event = parsed;
      } catch (error) {
        console.error("Could not parse a chat server event.", error);
        return;
      }

      if (event.status === MessageStatus.SENT) {
        if (
          typeof event.id !== "number" ||
          typeof event.messageText !== "string" ||
          typeof event.fromNumber !== "string" ||
          typeof event.conversationId !== "number"
        ) {
          console.error("Chat server sent an incomplete message.", event);
          return;
        }

        const receivedMessage: Message = {
          id: event.id,
          messageText: event.messageText,
          fromNumber: event.fromNumber,
          status:
            event.fromNumber === user.phoneNumber
              ? MessageStatus.DELIVERED
              : MessageStatus.SENT,
          sentAt:
            typeof event.sentAt === "string"
              ? new Date(event.sentAt)
              : undefined,
          conversationId: event.conversationId,
        };
        if (activeConversationId.current === event.conversationId) {
          dispatch(setMessage(receivedMessage));
        } else if (isLoadingConversation.current) {
          pendingIncomingMessages.current.push(receivedMessage);
        }
      } else if (event.status === MessageStatus.JOIN) {
        const chat = toChat(event);
        if (!chat) {
          console.error("Chat server sent an incomplete join event.", event);
          return;
        }
        dispatch(joinChat(chat));
        toast({ title: `${chat.name || "A user"} joined the chat!` });
      } else if (event.status === MessageStatus.LEAVE) {
        if (typeof event.phoneNumber !== "string") {
          console.error("Chat server sent an incomplete leave event.", event);
          return;
        }
        dispatch(leaveChat(event.phoneNumber));
        toast({
          title: `${typeof event.name === "string" ? event.name : "A user"} left the chat!`,
        });
      }
    },
    [dispatch, toast, user.phoneNumber]
  );

  useEffect(() => {
    if (!user.id) return;

    const controller = new AbortController();
    const fetchChats = async () => {
      try {
        const response = await axiosInstance.get("/v1/allChats", {
          signal: controller.signal,
        });
        const responseData: unknown = response.data?.data;
        if (!Array.isArray(responseData)) {
          throw new Error("The server returned an invalid chat list.");
        }
        dispatch(
          setFetchedChats(
            responseData
              .filter(isChat)
              .filter((chat) => chat.id !== user.id)
          )
        );
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("Could not fetch chats.", error);
        toast({
          title: getErrorMessage(error, "Unable to load your chats."),
          description: "Please refresh the page and try again.",
          variant: "destructive",
        });
      }
    };

    void fetchChats();
    return () => controller.abort();
  }, [dispatch, toast, user.id]);

  const fetchSelectedChatMessages = useCallback(
    async (userIds: number[], signal: AbortSignal) => {
      try {
        const response = await axiosInstance.get("/v1/users/messages", {
          params: {
            userId1: userIds[0],
            userId2: userIds[1],
          },
          signal,
        });
        const responseData: unknown = response.data?.data;
        if (!isConversationMessagesResponse(responseData)) {
          throw new Error("The server returned an invalid conversation.");
        }

        const persistedMessages = responseData.messages.filter(
          isPersistedMessage
        );
        if (persistedMessages.length !== responseData.messages.length) {
          throw new Error("The server returned an invalid message.");
        }
        const messages = persistedMessages.map((message) => ({
          id: message.id,
          messageText: message.messageText,
          fromNumber: message.fromNumber,
          status: message.status,
          sentAt:
            typeof message.sentAt === "string"
              ? new Date(message.sentAt)
              : message.sentAt || undefined,
        }));

        activeConversationId.current = responseData.conversationId;
        dispatch(
          updateConversation({
            id: responseData.conversationId,
            messages,
          })
        );
        isLoadingConversation.current = false;
        const pendingMessages = pendingIncomingMessages.current.filter(
          (message) => message.conversationId === responseData.conversationId
        );
        pendingIncomingMessages.current = [];
        pendingMessages.forEach((message) => dispatch(setMessage(message)));
      } catch (error) {
        if (signal.aborted) return;
        isLoadingConversation.current = false;
        pendingIncomingMessages.current = [];
        console.error("Could not fetch conversation messages.", error);
        toast({
          title: getErrorMessage(error, "Fetching messages failed."),
          description: "Please try again later.",
          variant: "destructive",
        });
      }
    },
    [dispatch, toast]
  );

  useEffect(() => {
    activeConversationId.current = null;
    dispatch(updateConversation({ id: null, messages: [] }));
    pendingIncomingMessages.current = [];
    isLoadingConversation.current = Boolean(selectedChat?.id && user.id);
    if (!selectedChat?.id || !user.id) return;

    const controller = new AbortController();
    void fetchSelectedChatMessages([user.id, selectedChat.id], controller.signal);
    return () => {
      controller.abort();
      isLoadingConversation.current = false;
      pendingIncomingMessages.current = [];
    };
  }, [dispatch, fetchSelectedChatMessages, selectedChat?.id, user.id]);

  const connectToStompClient = useCallback(async () => {
    if (!user.id) return;

    dispatch(setConnectionStatus("connecting"));
    try {
      if (!getStompClient()?.connected) {
        await initializeStompClient();
      }

      const client = getStompClient();
      if (!client?.connected) {
        throw new Error("The chat server connection was not established.");
      }

      if (subscribeToPublicTopic(onMessageReceived)) {
        client.send("/app/chat.addUser", {}, JSON.stringify(user));
      }
      dispatch(setConnectionStatus("connected"));
    } catch (error) {
      console.error("Could not connect to the chat server.", error);
      dispatch(setConnectionStatus("error"));
      toast({
        title: "Chat connection failed.",
        description: "Refresh the page to reconnect.",
        variant: "destructive",
      });
    }
  }, [dispatch, onMessageReceived, toast, user]);

  useEffect(() => {
    if (connectionStatus === "disconnected") {
      void connectToStompClient();
    }
    return () => {
      if (connectionStatus === "connected") {
        disconnectStompClient();
      }
    };
  }, [connectionStatus, connectToStompClient]);

  const handleLogout = async () => {
    try {
      await axiosInstance.post("/v1/logout");
      disconnectStompClient();
      setStompAuthToken(null);
      window.location.assign("/");
    } catch (error) {
      console.error("Could not log out.", error);
      toast({
        title: getErrorMessage(error, "Logout failed."),
        description: "Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="h-screen">
      <ResizablePanelGroup direction="horizontal">
        <Sidebar>
          <div className="flex justify-center items-center h-[10%] bg-gray-100">
            <div className="absolute left-4">
              <Button variant="outline" size="icon" onClick={handleLogout}>
                <CiLogout className="h-4 w-4" />
              </Button>
            </div>
            <p className="logo">Chat Connect</p>
          </div>
          <ChatList chats={chats} handleChatSelection={handleChatSelection} />
        </Sidebar>
        <ResizableHandle />
        <ChatRoom>
          <ChatWindow
            selectedChat={selectedChat}
            selectedChatMessages={conversation.messages}
          />
        </ChatRoom>
      </ResizablePanelGroup>
    </div>
  );
}

export default Main;
