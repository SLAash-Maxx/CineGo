import { io } from "socket.io-client";

const socketUrl = import.meta.env.VITE_API_URL;

const socket = io(
    socketUrl === "/" ? window.location.origin : socketUrl,
    {
        transports: ["websocket"],
        autoConnect: false
    }
);

export function syncSocketAuthentication(token) {

    const nextToken =
        typeof token === "string" && token.length > 0
            ? token
            : null;

    const previousToken = socket.auth?.token ?? null;

    if (previousToken === nextToken) {
        return;
    }

    const shouldReconnect =
        socket.connected || socket.active;

    socket.auth = nextToken
        ? { token: nextToken }
        : {};

    if (shouldReconnect) {
        socket.disconnect();
        socket.connect();
    }
}

export default socket;