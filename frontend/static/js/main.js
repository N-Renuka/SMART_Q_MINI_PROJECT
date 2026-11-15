
window.SMARTQ_API_BASE_URL = "http://127.0.0.1:5000/api";

let smartQRefreshTimer = null;
let smartQCountdownTimer = null;
let smartQCurrentToken = null;
let smartQReadySeconds = 0;
let smartQLastCountdownStatus = "";
let smartQNotificationSent = false;

document.addEventListener("DOMContentLoaded", () => {
    const currentUser = JSON.parse(
        localStorage.getItem("smartqCurrentUser") || "null"
    );

    if (!currentUser) {
        window.location.href = "/login";
        return;
    }

    const welcomeMessage = document.getElementById("welcomeMessage");

    if (welcomeMessage) {
        welcomeMessage.textContent =
            `Welcome, ${currentUser.name || "Customer"}!`;
    }

    const savedToken = JSON.parse(
        localStorage.getItem("smartqToken") || "null"
    );

    if (!savedToken || !savedToken.number) {
        updateStatus("No active token found. Please book a token.");
        return;
    }

    smartQCurrentToken = savedToken;

    setupLogout();
    setupNotificationButton();
    setupVoiceButton();
    setupNotificationPreference();
    setupReadyButton();

    loadQueueData();

    smartQRefreshTimer = setInterval(loadQueueData, 5000);
});


function setupLogout() {
    const logoutButton = document.getElementById("logoutButton");

    if (!logoutButton) return;

    logoutButton.addEventListener("click", () => {
        localStorage.removeItem("smartqCurrentUser");
        localStorage.removeItem("smartqToken");

        if (smartQRefreshTimer) {
            clearInterval(smartQRefreshTimer);
        }

        stopCountdown();
        window.location.href = "/";
    });
}


function setupNotificationButton() {
    const notifyButton = document.getElementById("notifyButton");

    if (!notifyButton) return;

    notifyButton.addEventListener("click", async () => {
        if (!("Notification" in window)) {
            updateStatus("Your browser does not support notifications.");
            return;
        }

        const permission = await Notification.requestPermission();

        if (permission === "granted") {
            updateStatus("Browser notifications enabled!");
            new Notification("SMART Q", {
                body: "You will receive queue reminders."
            });
        } else {
            updateStatus("Please allow notifications in your browser settings.");
        }
    });
}


function setupNotificationPreference() {
    const preference = document.getElementById("notificationMinutes");

    if (!preference) return;

    const savedMinutes = localStorage.getItem("smartqNotificationMinutes");

    if (savedMinutes && ["5", "10", "20"].includes(savedMinutes)) {
        preference.value = savedMinutes;
    }

    preference.addEventListener("change", () => {
        localStorage.setItem(
            "smartqNotificationMinutes",
            preference.value
        );

        // Allow a reminder using the newly selected threshold.
        smartQNotificationSent = false;
        updateStatus(
            `You will be reminded ${preference.value} minutes before your turn.`
        );

        loadQueueData();
    });
}


function setupVoiceButton() {
    const voiceButton = document.getElementById("voiceButton");

    if (!voiceButton) return;

    function updateVoiceButton() {
        const enabled =
            localStorage.getItem("smartqVoiceEnabled") === "true";

        voiceButton.textContent = enabled
            ? "Disable Voice Alerts"
            : "Enable Voice Alerts";
    }

    updateVoiceButton();

    voiceButton.addEventListener("click", () => {
        const enabled =
            localStorage.getItem("smartqVoiceEnabled") === "true";

        localStorage.setItem(
            "smartqVoiceEnabled",
            enabled ? "false" : "true"
        );

        updateVoiceButton();

        if (!enabled) {
            speakMessage("SMART Q voice alerts enabled.");
        }
    });
}


function setupReadyButton() {
    const readyButton = document.getElementById("readyButton");

    if (!readyButton) return;

    readyButton.addEventListener("click", confirmReady);
}


async function loadQueueData() {
    try {
        const savedToken = JSON.parse(
            localStorage.getItem("smartqToken") || "null"
        );

        if (!savedToken || !savedToken.number) {
            updateStatus("Your token could not be found.");
            return;
        }

        const tokenNumber = savedToken.number;

        const [tokenResponse, queueResponse] = await Promise.all([
            fetch(
                `${window.SMARTQ_API_BASE_URL}/token/${encodeURIComponent(tokenNumber)}`
            ),
            fetch(`${window.SMARTQ_API_BASE_URL}/queue`)
        ]);

        if (!tokenResponse.ok || !queueResponse.ok) {
            throw new Error("Unable to retrieve queue information.");
        }

        const tokenData = await tokenResponse.json();
        const queueData = await queueResponse.json();

        displayToken(tokenData);
        displayActiveToken(queueData.active_token);

        const queue = queueData.queue || [];

        const myWaitingToken = queue.find(
            token => token.token_number === tokenNumber
        );

        if (tokenData.status === "WAITING" && myWaitingToken) {
            const peopleAhead = Math.max(
                0,
                myWaitingToken.position - 1
            );

            const waitTime = myWaitingToken.estimated_wait_minutes ?? 0;

            setText("peopleAhead", peopleAhead);
            setText("waitTime", `${waitTime} minutes`);

            checkQueueReminder(waitTime, tokenNumber);
        } else {
            setText("peopleAhead", "0");

            if (tokenData.status === "SERVING") {
                setText("waitTime", "Your turn is now");
            } else if (tokenData.status === "READY") {
                setText("waitTime", "Please proceed");
            } else {
                setText("waitTime", "0 minutes");
            }
        }

    } catch (error) {
        console.error("SMART Q error:", error);
        updateStatus("Unable to refresh queue. Please check your connection.");
    }
}


function displayActiveToken(activeToken) {
    const numberElement = document.getElementById("activeTokenNumber");
    const serviceElement = document.getElementById("activeTokenService");

    if (!activeToken) {
        if (numberElement) {
            numberElement.textContent = "No active token";
        }

        if (serviceElement) {
            serviceElement.textContent = "Waiting for the next customer";
        }

        return;
    }

    if (numberElement) {
        numberElement.textContent = activeToken.token_number || "N/A";
    }

    if (serviceElement) {
        serviceElement.textContent =
            `${activeToken.service || "Service"} (${activeToken.status || "ACTIVE"})`;
    }
}


function displayToken(token) {
    if (!token) return;

    const previousStatus = smartQCurrentToken
        ? smartQCurrentToken.status
        : null;

    smartQCurrentToken = token;

    setText("tokenNumber", token.token_number || "N/A");
    setText("serviceName", token.service || "N/A");

    const statusElement = document.getElementById("queueStatus");

    if (statusElement) {
        statusElement.textContent = token.status || "UNKNOWN";
    }

    const readyButton = document.getElementById("readyButton");

    if (token.status === "WAITING") {
        setText("readyTitle", "Please wait for your turn");
        setText("readyDescription", "We will notify you when your turn is approaching.");
        disableReadyButton(true);
        stopCountdown();

    } else if (token.status === "SERVING") {
        setText("readyTitle", "Your token is being called!");
        setText("readyDescription", "Please reach the service counter.");

        disableReadyButton(false);

        if (previousStatus !== "SERVING") {
            const seconds = Number(token.ready_seconds_remaining || 120);
            startCountdown(seconds);

            sendBrowserNotification(
                "SMART Q - Your Turn",
                `Token ${token.token_number} is being called. Please reach the counter.`
            );

            speakMessage("Your token is being called. Please reach the counter.");
        }

    } else if (token.status === "READY") {
        setText("readyTitle", "Your turn is ready");
        setText("readyDescription", "Please proceed to the service counter.");
        disableReadyButton(true);
        stopCountdown();

    } else if (token.status === "COMPLETED") {
        setText("readyTitle", "Service completed");
        setText("readyDescription", "Thank you for using SMART Q.");
        disableReadyButton(true);
        stopCountdown();

    } else if (token.status === "REMOVED") {
        setText("readyTitle", "Token expired or removed");
        setText("readyDescription", "Please contact the staff for assistance.");
        disableReadyButton(true);
        stopCountdown();
    }
}


function checkQueueReminder(waitMinutes, tokenNumber) {
    const preference = document.getElementById("notificationMinutes");

    const selectedMinutes = preference
        ? Number(preference.value)
        : Number(localStorage.getItem("smartqNotificationMinutes") || 10);

    const reminderKey = `smartqReminderSent_${tokenNumber}`;

    if (
        waitMinutes > 0 &&
        waitMinutes <= selectedMinutes &&
        localStorage.getItem(reminderKey) !== "true"
    ) {
        sendBrowserNotification(
            "SMART Q - Your Turn Is Approaching",
            `Your estimated waiting time is ${waitMinutes} minutes. Please get ready.`
        );

        speakMessage(
            `Your turn is approaching. Estimated waiting time is ${waitMinutes} minutes.`
        );

        localStorage.setItem(reminderKey, "true");
    }
}


function sendBrowserNotification(title, message) {
    if ("Notification" in window && Notification.permission === "granted") {
        new Notification(title, {
            body: message
        });
    }
}


function speakMessage(message) {
    const voiceEnabled =
        localStorage.getItem("smartqVoiceEnabled") === "true";

    if (!voiceEnabled || !("speechSynthesis" in window)) {
        return;
    }

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(message);
    speech.lang = "en-IN";

    window.speechSynthesis.speak(speech);
}


async function confirmReady() {
    if (!smartQCurrentToken || !smartQCurrentToken.token_number) {
        updateStatus("Token information is unavailable.");
        return;
    }

    try {
        const response = await fetch(
            `${window.SMARTQ_API_BASE_URL}/ready/${encodeURIComponent(smartQCurrentToken.token_number)}`,
            {
                method: "POST"
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to confirm readiness.");
        }

        updateStatus(data.message || "Your readiness has been confirmed.");
        await loadQueueData();

    } catch (error) {
        console.error(error);
        updateStatus(error.message || "Unable to confirm readiness.");
    }
}


function startCountdown(seconds) {
    stopCountdown();

    smartQReadySeconds = Math.max(0, Number(seconds) || 0);
    updateCountdownDisplay();

    smartQCountdownTimer = setInterval(() => {
        if (smartQReadySeconds > 0) {
            smartQReadySeconds--;
            updateCountdownDisplay();
        } else {
            stopCountdown();
            updateStatus("Please wait for the staff to update your token.");
        }
    }, 1000);
}


function updateCountdownDisplay() {
    const minutes = Math.floor(smartQReadySeconds / 60);
    const seconds = smartQReadySeconds % 60;

    setText(
        "countdown",
        `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
    );
}


function stopCountdown() {
    if (smartQCountdownTimer) {
        clearInterval(smartQCountdownTimer);
        smartQCountdownTimer = null;
    }

    setText("countdown", "--:--");
}


function disableReadyButton(disabled) {
    const readyButton = document.getElementById("readyButton");

    if (readyButton) {
        readyButton.disabled = disabled;
    }
}


function updateStatus(message) {
    setText("dashboardMessage", message);
}


function setText(elementId, value) {
    const element = document.getElementById(elementId);

    if (element) {
        element.textContent = value;
    }
}
