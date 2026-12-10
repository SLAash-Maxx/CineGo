import { io } from "socket.io-client";

const socketUrl = import.meta.env.VITE_API_URL;

const socket = io(
    socketUrl === "/" ? window.location.origin : socketUrl,
    {
        transports: ["websocket"],
        autoConnect: false
    }
);

export default socket;