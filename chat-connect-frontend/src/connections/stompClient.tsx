import SockJS from "sockjs-client";
import Stomp from "stompjs";

let stompClient: any = null;
let connectionPromise: Promise<any> | null = null;
let publicSubscription: any = null;

const initializeStompClient = () => {
  if (stompClient?.connected) return Promise.resolve(stompClient);
  if (connectionPromise) return connectionPromise;

  connectionPromise = new Promise((resolve, reject) => {
    try {
      const socket = new SockJS(import.meta.env.VITE_REACT_APP_PUBLIC_SOCKET_ENDPOINT);
      stompClient = Stomp.over(socket);
      stompClient.connect(
        {},
        (response: any) => resolve(response),
        (error: any) => reject(error)
      );
    } catch (error) {
      reject(error);
      console.log(error, "Could not connect to WebSocket server.");
    }
  }).finally(() => {
    connectionPromise = null;
  });

  return connectionPromise;
};

const subscribeToPublicTopic = (callback: (payload: any) => void) => {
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
    stompClient.disconnect();
    stompClient = null;
  }
  connectionPromise = null;
};

const getStompClient = () => {
  return stompClient;
};

export {
  initializeStompClient,
  subscribeToPublicTopic,
  getStompClient,
  disconnectStompClient,
};
