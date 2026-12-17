import Message from "./Message";

interface Conversation{
    id: number | null;
    fromUserId?: number;
    toUserId?: number;
    messages: Message[];
    joinedAt?: Date;
}

export default Conversation;