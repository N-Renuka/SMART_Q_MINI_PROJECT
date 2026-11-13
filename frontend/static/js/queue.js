
const API_BASE = "http://127.0.0.1:5000";

let tokenId = null;
let readyDeadline = null;
let countdownInterval = null;
let pollingInterval = null;
let alertTimes = [10, 5];
let notifiedTimes = new Set();
let calledAnnouncementSent = false;

const getElement = id => document.getElementById(id);

function getBookingInformation() {
    try {
        const booking = JSON.parse(
            localStorage.getItem("smartQBooking") || "null"
        );

        if (!booking) {
            getElement("queueMessage").textContent =
                "No booking found. Please book your token first.";
            return null;
        }

        return booking;
    } catch (error) {
        getElement("queueMessage").textContent =
            "Unable to read your booking information.";
        return null;
    }
}


// Load customer's selected alert times
function loadAlertSettings() {
    try {
        const saved = JSON.parse(
            localStorage.getItem("smartQAlertTimes") || "[10,5]"
        );

        if (Array.isArray(saved)) {
            alertTimes = saved
                .map(Number)
                .filter(value => [15, 10, 5, 2, 1].includes(value));
        }
    } catch (error) {
        alertTimes = [10, 5];
    }

    document.querySelectorAll(".alert-time").forEach(checkbox => {
        checkbox.checked = alertTimes.includes(Number(checkbox.value));
    });
}


// Save selected alert times
async function saveAlertSettings() {
    const selected = Array.from(
        document.querySelectorAll(".alert-time:checked")
    ).map(item => Number(item.value));

    if (selected.length === 0) {
        getElement("settingsMessage").textContent =
            "Please select at least one notification time.";
        return;
    }

    alertTimes = selected.sort((a, b) => b - a);

    localStorage.setItem(
        "smartQAlertTimes",
        JSON.stringify(alertTimes)
    );

    getElement("settingsMessage").textContent =
        "Notification settings saved successfully.";

    if (!tokenId) return;

    try {
        const response = await fetch(
            `${API_BASE}/api/tokens/${encodeURIComponent(tokenId)}/notification-settings`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    notification_minutes: alertTimes
                })
            }
        );

        if (!response.ok) {
            getElement("settingsMessage").textContent =
                "Saved on this device. Server settings could not be updated.";
        }
    } catch (error) {
        getElement("settingsMessage").textContent =
            "Saved on this device. Server connection is unavailable.";
    }
}


// Display booking and queue information
function displayQueueInformation(data) {
    getElement("tokenNumber").textContent =
        data.token_number || data.token || "--";

    getElement("industryName").textContent =
        data.industry || "--";

    getElement("serviceName").textContent =
        data.service_name || data.service || "--";

    getElement("serviceTime").textContent =
        data.estimated_service_minutes != null
            ? `${data.estimated_service_minutes} minutes`
            : "--";

    getElement("peopleAhead").textContent =
        data.people_ahead != null
            ? data.people_ahead
            : "--";

    if (data.estimated_wait_minutes != null) {
        updateWaitingTime(data.estimated_wait_minutes);
    }
}


// Send alert when selected waiting-time threshold is reached
function updateWaitingTime(minutes) {
    const wait = Math.max(0, Number(minutes) || 0);

    getElement("waitingTime").textContent =
        `${wait} ${wait === 1 ? "minute" : "minutes"}`;

    const dueTimes = alertTimes.filter(time =>
        wait <= time && !notifiedTimes.has(time)
    );

    if (dueTimes.length === 0) return;

    dueTimes.forEach(time => notifiedTimes.add(time));

    let message;

    if (dueTimes.length > 1) {
        message =
            `Your turn is approaching. Your estimated waiting time is ${wait} minutes. Please get ready.`;
    } else {
        message =
            `Your turn is expected in approximately ${dueTimes[0]} minutes. Please get ready.`;
    }

    sendSmartQNotification(
        "SMART Q - Turn Approaching",
        message
    );
}


// Handle statuses received from backend
function handleQueueStatus(data) {
    const status = String(data.status || "WAITING").toUpperCase();

    getElement("queueStatus").textContent = status;

    if (status === "WAITING") {
        getElement("readyButton").disabled = true;
        getElement("readyTitle").textContent = "Waiting for Your Turn";
        getElement("readyDescription").textContent =
            "We will notify you when your turn is approaching.";

        getElement("queueMessage").textContent =
            "Your token is active. Queue information is updating.";
    }

    if (status === "NEXT") {
        getElement("readyButton").disabled = true;
        getElement("readyTitle").textContent = "You Are Next!";
        getElement("readyDescription").textContent =
            "Please get ready. Your turn is approaching.";

        getElement("queueMessage").textContent =
            "You are next in the queue.";
    }

    if (status === "CALLED") {
        getElement("readyTitle").textContent =
            "Your Turn Has Arrived!";

        getElement("readyDescription").textContent =
            "Click I'm Ready within 2 minutes to confirm your availability.";

        getElement("queueMessage").textContent =
            "Your turn has arrived. Please confirm your readiness.";

        if (data.ready_deadline) {
            startReadyCountdown(data.ready_deadline);
            getElement("readyButton").disabled = false;
        } else {
            getElement("readyButton").disabled = true;
            getElement("countdown").textContent = "--:--";
        }

        if (!calledAnnouncementSent) {
            calledAnnouncementSent = true;

            sendSmartQNotification(
                "SMART Q - Your Turn",
                "Your turn has arrived. Please confirm within 2 minutes."
            );
        }
    }

    if (status === "READY") {
        getElement("readyButton").disabled = true;
        getElement("readyTitle").textContent = "Ready Confirmed!";
        getElement("readyDescription").textContent =
            "Your readiness has been confirmed.";

        getElement("readyMessage").textContent =
            "Please proceed when instructed.";

        stopReadyCountdown();
    }

    if (status === "EXPIRED") {
        getElement("readyButton").disabled = true;
        getElement("readyTitle").textContent = "Token Expired";
        getElement("readyDescription").textContent =
            "Your confirmation time has expired.";

        getElement("readyMessage").textContent =
            "Your token is no longer active.";

        stopReadyCountdown();
    }

    if (status === "COMPLETED") {
        getElement("readyButton").disabled = true;
        getElement("readyTitle").textContent = "Service Completed";
        getElement("readyDescription").textContent =
            "Your service has been completed successfully.";

        stopReadyCountdown();
    }

    if (status === "CANCELLED") {
        getElement("readyButton").disabled = true;
        getElement("readyTitle").textContent = "Token Cancelled";
        getElement("readyDescription").textContent =
            "This token has been cancelled.";

        stopReadyCountdown();
    }
}


// Start countdown using the deadline supplied by backend
function startReadyCountdown(deadline) {
    const parsedDeadline = new Date(deadline).getTime();

    if (Number.isNaN(parsedDeadline)) {
        getElement("countdown").textContent = "--:--";
        getElement("readyButton").disabled = true;
        return;
    }

    if (readyDeadline === parsedDeadline && countdownInterval) {
        updateCountdown();
        return;
    }

    stopReadyCountdown();

    readyDeadline = parsedDeadline;

    updateCountdown();

    countdownInterval = setInterval(updateCountdown, 1000);
}


// Update countdown every second
function updateCountdown() {
    if (!readyDeadline) return;

    const remaining = Math.max(
        0,
        Math.ceil((readyDeadline - Date.now()) / 1000)
    );

    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;

    getElement("countdown").textContent =
        `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

    if (remaining === 0) {
        stopReadyCountdown();

        getElement("readyButton").disabled = true;

        getElement("readyMessage").textContent =
            "Confirmation time ended. Checking token status...";

        fetchQueueStatus();
    }
}


// Stop countdown
function stopReadyCountdown() {
    if (countdownInterval) {
        clearInterval(countdownInterval);
        countdownInterval = null;
    }

    readyDeadline = null;
}


// Customer clicks I'm Ready
async function confirmReady() {
    if (!tokenId || getElement("readyButton").disabled) {
        return;
    }

    getElement("readyButton").disabled = true;

    getElement("readyMessage").textContent =
        "Confirming your readiness...";

    try {
        const response = await fetch(
            `${API_BASE}/api/tokens/${encodeURIComponent(tokenId)}/ready`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    ready: true
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            getElement("readyMessage").textContent =
                data.message || "Could not confirm readiness.";

            getElement("readyButton").disabled = false;
            return;
        }

        if (data.status) {
            handleQueueStatus(data);
        } else {
            getElement("readyMessage").textContent =
                data.message || "Your readiness response was received.";
        }

        await fetchQueueStatus();

    } catch (error) {
        console.error("Ready confirmation error:", error);

        getElement("readyMessage").textContent =
            "Unable to connect to the server. Please try again.";

        getElement("readyButton").disabled = false;
    }
}


// Fetch latest queue status from backend
async function fetchQueueStatus() {
    if (!tokenId) return;

    try {
        const response = await fetch(
            `${API_BASE}/api/tokens/${encodeURIComponent(tokenId)}/status`
        );

        if (!response.ok) {
            throw new Error("Queue status request failed.");
        }

        const data = await response.json();

        displayQueueInformation(data);
        handleQueueStatus(data);

    } catch (error) {
        console.error("Queue status error:", error);

        getElement("queueMessage").textContent =
            "Cannot connect to SMART Q backend. Please check whether the Flask server is running.";
    }
}


// Initialize dashboard
document.addEventListener("DOMContentLoaded", function () {
    const booking = getBookingInformation();

    if (!booking) {
        getElement("readyButton").disabled = true;
        return;
    }

    getElement("industryName").textContent =
        booking.industry || "--";

    getElement("serviceName").textContent =
        booking.service || "--";

    getElement("serviceTime").textContent =
        booking.service_duration_minutes != null
            ? `${booking.service_duration_minutes} minutes`
            : "--";

    getElement("tokenNumber").textContent =
        booking.token_number || "--";

    tokenId = booking.token_id;

    if (!tokenId) {
        getElement("queueMessage").textContent =
            "The backend token ID is missing. Please check the booking response.";
        getElement("readyButton").disabled = true;
        return;
    }

    loadAlertSettings();

    getElement("saveAlertSettings").addEventListener(
        "click",
        saveAlertSettings
    );

    getElement("readyButton").addEventListener(
        "click",
        confirmReady
    );

    fetchQueueStatus();

    pollingInterval = setInterval(fetchQueueStatus, 5000);
});