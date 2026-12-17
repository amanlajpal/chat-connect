import SockJS from "sockjs-client";
import Stomp, {
  type Client,
  type Message as StompMessage,
  type Subscription,
} from "stompjs";

let stompClient: Client | null = null;
let connectionPromise: Promise<void> | null = null;
let publicSubscription: Subscription | null = null;
let stompAuthToken: string | null = null;

const setStompAuthToken = (token: string | null) => {
  stompAuthToken = token;
};

const initializeStompClient = () => {
  if (stompClient?.connected) return Promise.resolve(stompClient);
  if (connectionPromise) return connectionPromise;
  if (!stompAuthToken) {
    return Promise.reject(new Error("Missing authentication token for chat connection."));
  }

  connectionPromise = new Promise<void>((resolve, reject) => {
    try {
      const socketEndpoint = import.meta.env.PROD
        ? new URL("/ws", window.location.origin).toString()
        : import.meta.env.VITE_REACT_APP_PUBLIC_SOCKET_ENDPOINT;
      const socket = new SockJS(socketEndpoint);
      stompClient = Stomp.over(socket);
      stompClient.connect(
        { Authorization: `Bearer ${stompAuthToken}` },
        () => resolve(),
        (error) =>
          reject(
            new Error(
              typeof error === "string"
                ? error
                : error.body || "WebSocket connection failed."
            )
          )
      );
    } catch (error) {
      reject(error);
      console.error("Could not connect to WebSocket server.", error);
    }
  }).finally(() => {
    connectionPromise = null;
  });

  return connectionPromise;
};

const subscribeToPublicTopic = (callback: (payload: StompMessage) => void) => {
  if (!stompClient?.connected || publicSubscription) return false;
  publicSubscription = stompClient.subscribe("/topic/public", callback);
  return true;
};

const disconnectStompClient = () => {
  if (publicSubscription) {
    publicSubscription.unsubscribe();
    publicSubscription = null;
  }
  if (stompClient) {
    stompClient.disconnect(() => {});
    stompClient = null;
  }
  connectionPromise = null;
};

const getStompClient = (): Client | null => {
  return stompClient;
};

export {
  initializeStompClient,
  setStompAuthToken,
  subscribeToPublicTopic,
  getStompClient,
  disconnectStompClient,
};
