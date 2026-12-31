// The JWT expiry schedules UI cleanup only. The server verifies credentials.
export function watchSessionExpiry(socket, token, logout) {
    if (!token) return;

    let timer;
    let stopped = false;
    let expiry = null;
    try {
        const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        const { exp } = JSON.parse(atob(part));
        if (Number.isSafeInteger(exp) && Number.isSafeInteger(exp * 1000)) {
            expiry = exp * 1000;
        }
    } catch {
        // Invalid tokens are handled by the authentication endpoints.
    }

    function expire() {
        if (stopped || socket.auth?.token !== token) return;
        stop();
        logout();
        // The server may have already closed the authenticated transport.
        if (!socket.auth?.token && !socket.active && !socket.connected &&
            socket.hasListeners("seats:updated")) {
            socket.connect();
        }
    }

    function check() {
        clearTimeout(timer);
        if (stopped || expiry === null) return;
        const remaining = expiry - Date.now();
        if (remaining <= 0) {
            expire();
            return;
        }
        timer = setTimeout(check, Math.min(remaining, 2147483647));
    }

    function rejected(error) {
        if (error?.data?.code === "AUTH_EXPIRED") expire();
    }

    function stop() {
        stopped = true;
        clearTimeout(timer);
        socket.off("connect_error", rejected);
        window.removeEventListener("focus", check);
        document.removeEventListener("visibilitychange", check);
    }

    socket.on("connect_error", rejected);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    check();
    return stop;
}
