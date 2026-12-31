import socket from "../../../services/socket";
import { fetchSeatAvailability } from "./seatApi";
import { isValidObjectId } from "../utils/seatSelection";

const UPDATE_REASONS = new Set([
    "hold",
    "release",
    "expiry",
    "booking-created",
    "booking-confirmed"
]);

const ACK_TIMEOUT_MS = 5000;

export function subscribeToSeatAvailability({
    showtimeId,
    onAvailability,
    onError = () => { },
    onConnectionChange = () => { },
    socketClient = socket,
    fetchAvailability = fetchSeatAvailability,
    ackTimeoutMs = ACK_TIMEOUT_MS
}) {
    if (!isValidObjectId(showtimeId)) {
        throw new Error("Invalid showtime ID");
    }

    if (typeof onAvailability !== "function") {
        throw new Error(
            "Availability callback is required"
        );
    }

    const normalizedId = showtimeId.toLowerCase();

    let active = true;
    let joined = false;
    let joining = false;
    let joinRequested = false;
    let connectionVersion = 0;
    let requestVersion = 0;
    let requestController = null;

    const retryDelays = [1000, 2000, 4000];
    let joinRetryTimer = null;
    let retryIndex = 0;

    function resetJoinRetries() {
        clearTimeout(joinRetryTimer);
        joinRetryTimer = null;
        retryIndex = 0;
    }

    function retryJoin(version) {
        if (
            retryIndex >= retryDelays.length ||
            joinRetryTimer !== null
        ) {
            return;
        }

        joinRetryTimer = setTimeout(() => {
            joinRetryTimer = null;

            if (
                active &&
                version === connectionVersion
            ) {
                joinRoom();
            }
        }, retryDelays[retryIndex++]);
    }

    function cancelRefresh() {
        requestVersion++;

        if (requestController) {
            requestController.abort();
            requestController = null;
        }
    }

    async function refresh() {
        if (!active) {
            return;
        }

        cancelRefresh();

        const version = requestVersion;
        const controller = new AbortController();

        requestController = controller;

        try {
            const response = await fetchAvailability(
                normalizedId,
                {
                    signal: controller.signal
                }
            );

            if (
                !active ||
                controller.signal.aborted ||
                version !== requestVersion
            ) {
                return;
            }

            onAvailability(response);

        } catch (error) {
            if (
                !active ||
                controller.signal.aborted ||
                version !== requestVersion
            ) {
                return;
            }

            onError(error);

        } finally {
            if (requestController === controller) {
                requestController = null;
            }
        }
    }

    function joinRoom() {
        if (
            !active ||
            !socketClient.connected ||
            joined ||
            joining
        ) {
            return;
        }

        joining = true;
        joinRequested = true;

        const version = connectionVersion;

        socketClient
            .timeout(ackTimeoutMs)
            .emit(
                "showtime:join",
                { showtimeId: normalizedId },
                (error, response) => {

                    if (
                        !active ||
                        version !== connectionVersion
                    ) {
                        return;
                    }

                    joining = false;

                    if (
                        error ||
                        response?.success !== true ||
                        response?.data?.showtimeId !== normalizedId
                    ) {
                        joined = false;

                        if (error && socketClient.connected) {
                            retryJoin(version);
                        }

                        onConnectionChange(
                            "subscription_error"
                        );

                        onError(
                            new Error(
                                error?.message ||
                                response?.message ||
                                "Failed to join showtime room"
                            )
                        );

                        void refresh();
                        return;
                    }

                    resetJoinRetries();
                    joined = true;

                    onConnectionChange("subscribed");

                    void refresh();
                }
            );
    }

    function handleConnect() {
        if (!active) {
            return;
        }

        resetJoinRetries();
        connectionVersion++;

        joined = false;
        joining = false;

        joinRequested = false;

        onConnectionChange("connected");

        joinRoom();
    }

    function handleDisconnect() {
        if (!active) {
            return;
        }

        resetJoinRetries();
        connectionVersion++;

        joined = false;
        joining = false;

        joinRequested = false;

        cancelRefresh();

        onConnectionChange("disconnected");
    }



    function handleConnectError(error) {
        if (!active) {
            return;
        }

        onConnectionChange("connection_error");

        onError(error);
    }

    function handleSeatUpdate(event) {
        if (
            !active ||
            !event ||
            event.showtimeId !== normalizedId ||
            !UPDATE_REASONS.has(event.reason)
        ) {
            return;
        }

        void refresh();
    }

    function unsubscribe() {
        if (!active) {
            return;
        }

        const shouldLeave =
            socketClient.connected &&
            joinRequested;

        active = false;

        resetJoinRetries();
        connectionVersion++;

        joined = false;
        joining = false;

        cancelRefresh();

        socketClient.off(
            "connect",
            handleConnect
        );

        socketClient.off(
            "disconnect",
            handleDisconnect
        );

        socketClient.off(
            "connect_error",
            handleConnectError
        );

        socketClient.off(
            "seats:updated",
            handleSeatUpdate
        );

        if (shouldLeave) {
            socketClient
                .timeout(ackTimeoutMs)
                .emit(
                    "showtime:leave",
                    {
                        showtimeId: normalizedId
                    },
                    () => { }
                );
        }
    }

    socketClient.on(
        "connect",
        handleConnect
    );

    socketClient.on(
        "disconnect",
        handleDisconnect
    );

    socketClient.on(
        "connect_error",
        handleConnectError
    );

    socketClient.on(
        "seats:updated",
        handleSeatUpdate
    );

    if (socketClient.connected) {
        handleConnect();   //////////////////////////////////////
    } else {
        onConnectionChange("connecting");

        void refresh();

        socketClient.connect();
    }

    return {
        refresh,
        unsubscribe
    };
}
