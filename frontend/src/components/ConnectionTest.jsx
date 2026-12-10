import { useEffect, useState } from "react";
import api from "../services/api";
import socket from "../services/socket";

function ConnectionTest() {
    const [apiStatus, setApiStatus] = useState("Connecting...");
    const [socketStatus, setSocketStatus] = useState("Connecting...");

    useEffect(() => {
        api.get("/api/health")
            .then(() => setApiStatus("Connected"))
            .catch(() => setApiStatus("Failed"));

        const onConnect = () => setSocketStatus("Connected");
        const onDisconnect = () => setSocketStatus("Disconnected");
        const onError = () => setSocketStatus("Failed");

        socket.on("connect", onConnect);
        socket.on("disconnect", onDisconnect);
        socket.on("connect_error", onError);

        socket.connect();

        return () => {
            socket.off("connect", onConnect);
            socket.off("disconnect", onDisconnect);
            socket.off("connect_error", onError);
            socket.disconnect();
        };
    }, []);

    return (
        <section>
            <h1>System Connection Test</h1>
            <p>REST API: {apiStatus}</p>
            <p>WebSocket: {socketStatus}</p>
        </section>
    );
}

export default ConnectionTest;