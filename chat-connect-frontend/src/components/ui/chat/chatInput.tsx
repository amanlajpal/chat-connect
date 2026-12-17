import { useState, type ChangeEvent } from "react";
import { Button } from "../common/button";
import { Textarea } from "../common/textarea";
import { AiOutlineSend } from "react-icons/ai";
import { useSelector } from "react-redux";
import { getStompClient } from "@/connections/stompClient";
import Message, { MessageStatus } from "@/interfaces/Message";
import { RootState } from "@/store";
import { useToast } from "../common/use-toast";

function ChatInput() {
  const [messageInput, setMessageInput] = useState("");
  const user = useSelector((state: RootState) => state.user.value);
  const conversation = useSelector(
    (state: RootState) => state.conversation.value
  );
  const connectionStatus = useSelector(
    (state: RootState) => state.connectionStatus.value
  );
  const { toast } = useToast();
  const canSend =
    connectionStatus === "connected" &&
    conversation.id !== null &&
    Boolean(user.phoneNumber);

  function sendMessage() {
    const messageContent = messageInput.trim();
    const stompClient = getStompClient();
    if (
      !messageContent ||
      conversation.id === null ||
      !user.phoneNumber ||
      !stompClient?.connected
    ) {
      return false;
    }

    const message: Message = {
      messageText: messageContent,
      fromNumber: user.phoneNumber,
      status: MessageStatus.SENT,
      conversationId: conversation.id,
    };

    try {
      stompClient.send("/app/chat.sendMessage", {}, JSON.stringify(message));
      return true;
    } catch (error) {
      console.error("Could not send message.", error);
      toast({
        title: "Message could not be sent.",
        description: "Please try again.",
        variant: "destructive",
      });
      return false;
    }
  }

  return (
    <div className="flex gap-4 fixed bottom-4 w-[60%]">
      <Textarea
        placeholder="Type your message here."
        className="w-[85%] min-h-[4rem]"
        onChange={(event: ChangeEvent<HTMLTextAreaElement>) =>
          setMessageInput(event.target.value)
        }
        value={messageInput || ""}
      />
      <Button
        variant="outline"
        className="h-auto w-[15%] ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        size="icon"
        onClick={() => {
          if (sendMessage()) {
            setMessageInput("");
          }
        }}
        disabled={!canSend || !messageInput.trim()}
      >
        <AiOutlineSend className="h-4 w-4" />
      </Button>
    </div>
  );
}

export default ChatInput;
