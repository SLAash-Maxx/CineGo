import { useEffect, useState } from "react";
import api from "./services/api";
import socket from "./services/socket";

function App() {
    const [backend, setBackend] = useState("Connecting...");
    const [connected, setConnected] = useState(false);

    useEffect(() => {
        api.get("/")
            .then((res) => setBackend(res.data.message))
            .catch(() => setBackend("Connection failed"));

        const onConnect = () => setConnected(true);
        const onDisconnect = () => setConnected(false);

        socket.on("connect", onConnect);
        socket.on("disconnect", onDisconnect);
        socket.connect();

        return () => {
            socket.off("connect", onConnect);
            socket.off("disconnect", onDisconnect);
            socket.disconnect();
        };
    }, []);

    return (
        <div style={{ padding: "40px" }}>
            <h1>CineGo</h1>
            <h2>System Connection Test</h2>

            <p>Frontend: Working</p>
            <p>Backend: {backend}</p>
            <p>
                Socket.IO: {connected ? "Connected" : "Disconnected"}
            </p>
        </div>
    );
}

export default App;