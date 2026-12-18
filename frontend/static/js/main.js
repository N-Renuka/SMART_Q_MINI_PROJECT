
window.SMARTQ_API_BASE_URL = "http://127.0.0.1:5000/api";

let smartQRefreshTimer = null;
let smartQCountdownTimer = null;
let smartQCurrentToken = null;
let smartQReadySeconds = 0;
let smartQNotificationSent = false;
let smartQIsRefreshing = false;


// =========================================
// CUSTOMER AUTHENTICATION
// =========================================

function getCustomerAuthToken() {
    return sessionStorage.getItem("smartqAuthToken");
}

function getCustomerHeaders() {
    const authToken = getCustomerAuthToken();

    return {
        "Authorization": `Bearer ${authToken}`,
        "Content-Type": "application/json"
    };
}


// =========================================
// CUSTOMER DASHBOARD INITIALIZATION
// =========================================

document.addEventListener("DOMContentLoaded", () => {

    const currentUser = JSON.parse(
        sessionStorage.getItem("smartqCurrentUser") || "null"
    );

    const authToken = getCustomerAuthToken();

    if (!currentUser || !authToken) {
        window.location.href = "/login";
        return;
    }

    const welcomeMessage = document.getElementById("welcomeMessage");

    if (welcomeMessage) {
        welcomeMessage.textContent =
            `Welcome, ${currentUser.name || "Customer"}!`;
    }


setupLogout();
setupNotificationButton();
setupVoiceButton();
setupNotificationPreference();
setupReadyButton();

// Restore the token if it exists in this tab.
const savedToken = JSON.parse(
    sessionStorage.getItem("smartqToken") || "null"
);

if (savedToken) {
    smartQCurrentToken = savedToken;
}

// Always retrieve the customer's latest booking from the database,
// even when sessionStorage has no saved token.
loadQueueData();

// Refresh queue and token status every 5 seconds.
smartQRefreshTimer = setInterval(loadQueueData, 5000);

});


// =========================================
// LOGOUT
// =========================================

function setupLogout() {

    const logoutButton = document.getElementById("logoutButton");

    if (!logoutButton) return;

    logoutButton.addEventListener("click", async () => {

        const authToken = getCustomerAuthToken();

        try {
            if (authToken) {
                await fetch(
                    `${window.SMARTQ_API_BASE_URL}/logout`,
                    {
                        method: "POST",
                        headers: getCustomerHeaders()
                    }
                );
            }
        } catch (error) {
            console.error("Logout error:", error);
        }

        sessionStorage.removeItem("smartqCurrentUser");
        sessionStorage.removeItem("smartqAuthToken");
        sessionStorage.removeItem("smartqToken");

        if (smartQRefreshTimer) {
            clearInterval(smartQRefreshTimer);
            smartQRefreshTimer = null;
        }

        stopCountdown();

        window.location.href = "/";
    });
}


// =========================================
// BROWSER NOTIFICATIONS
// =========================================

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

            updateStatus(
                "Please allow notifications in your browser settings."
            );

        }
    });
}


// =========================================
// NOTIFICATION PREFERENCE
// =========================================

function setupNotificationPreference() {

    const preference = document.getElementById("notificationMinutes");

    if (!preference) return;

    const savedMinutes = localStorage.getItem(
        "smartqNotificationMinutes"
    );

    if (savedMinutes && ["5", "10", "20"].includes(savedMinutes)) {
        preference.value = savedMinutes;
    }

    preference.addEventListener("change", () => {

        localStorage.setItem(
            "smartqNotificationMinutes",
            preference.value
        );

        smartQNotificationSent = false;

        updateStatus(
            `You will be reminded ${preference.value} minutes before your turn.`
        );

        loadQueueData();
    });
}


// =========================================
// VOICE ALERTS
// =========================================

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


// =========================================
// READY BUTTON
// =========================================

function setupReadyButton() {

    const readyButton = document.getElementById("readyButton");

    if (!readyButton) return;

    readyButton.addEventListener("click", confirmReady);
}


// =========================================
// LOAD CUSTOMER QUEUE
// =========================================


async function loadQueueData() {

    if (smartQIsRefreshing) return;

    smartQIsRefreshing = true;

    try {
        const authToken = getCustomerAuthToken();

        if (!authToken) {
            updateStatus("Please log in again.");
            return;
        }

        // ALWAYS retrieve the latest token from the database.
        const currentTokenResponse = await fetch(
            `${window.SMARTQ_API_BASE_URL}/my-token`,
            {
                method: "GET",
                headers: getCustomerHeaders()
            }
        );

        const currentTokenData = await currentTokenResponse.json();

        if (!currentTokenResponse.ok) {
            throw new Error(
                currentTokenData.error || "Unable to retrieve your booking."
            );
        }

        const savedToken = currentTokenData.token;

        if (!savedToken) {
            smartQCurrentToken = null;
            sessionStorage.removeItem("smartqToken");

            updateStatus(
                currentTokenData.message || "No token has been booked yet."
            );

            return;
        }

        const tokenNumber = savedToken.token_number;

        smartQCurrentToken = {
            ...savedToken,
            number: tokenNumber
        };

        sessionStorage.setItem(
            "smartqToken",
            JSON.stringify(smartQCurrentToken)
        );

        // Retrieve the latest status of this token.
        const tokenResponse = await fetch(
            `${window.SMARTQ_API_BASE_URL}/token/${encodeURIComponent(tokenNumber)}`,
            {
                method: "GET",
                headers: getCustomerHeaders()
            }
        );

        const tokenData = await tokenResponse.json();

        if (!tokenResponse.ok) {
            throw new Error(
                tokenData.error || "Unable to retrieve token status."
            );
        }

        displayToken({
            ...savedToken,
            ...tokenData
        });

        smartQCurrentToken = {
            ...savedToken,
            ...tokenData,
            number: tokenNumber
        };

        sessionStorage.setItem(
            "smartqToken",
            JSON.stringify(smartQCurrentToken)
        );

        await loadTokenNotification(tokenNumber);

        if (tokenData.status === "PENDING_VERIFICATION") {
            setText("peopleAhead", "--");
            setText("waitTime", "Awaiting verification");
            return;
        }

        const institutionName = savedToken.institution_name;
        const industry = savedToken.industry;
        const service = savedToken.service;

        if (!institutionName || !industry || !service) {
            updateStatus("Booking details are incomplete.");
            return;
        }

        const queueParams = new URLSearchParams({
            institution_name: institutionName,
            industry: industry,
            service: service
        });

        const queueResponse = await fetch(
            `${window.SMARTQ_API_BASE_URL}/queue?${queueParams.toString()}`
        );

        if (!queueResponse.ok) {
            throw new Error("Unable to retrieve queue information.");
        }

        const queueData = await queueResponse.json();

        displayActiveToken(queueData.active_token);

        const queue = queueData.queue || [];

        const myWaitingToken = queue.find(item =>
            String(item.token_number) === String(tokenNumber)
        );

        if (tokenData.status === "WAITING" && myWaitingToken) {

            const peopleAhead = Math.max(
                0,
                Number(myWaitingToken.position) - 1
            );

            const waitTime =
                myWaitingToken.estimated_wait_minutes ?? 0;

            setText("peopleAhead", peopleAhead);
            setText("waitTime", `${waitTime} minutes`);

            checkQueueReminder(waitTime, tokenNumber);

        } else {

            setText("peopleAhead", "0");

            if (tokenData.status === "SERVING") {
                setText("waitTime", "Your turn is now");

            } else if (tokenData.status === "READY") {
                setText("waitTime", "Please proceed");

            } else if (tokenData.status === "COMPLETED") {
                setText("waitTime", "Service completed");

            } else if (tokenData.status === "REMOVED") {
                setText("waitTime", "Token removed");

            } else {
                setText("waitTime", "0 minutes");
            }
        }

    } catch (error) {

        console.error("SMART Q error:", error);

        updateStatus(
            error.message || "Unable to refresh queue."
        );

    } finally {
        smartQIsRefreshing = false;
    }
}

// =========================================
// DISPLAY ACTIVE TOKEN
// =========================================

function displayActiveToken(activeToken) {

    const numberElement =
        document.getElementById("activeTokenNumber");

    const serviceElement =
        document.getElementById("activeTokenService");

    if (!activeToken) {

        if (numberElement) {
            numberElement.textContent = "No active token";
        }

        if (serviceElement) {
            serviceElement.textContent =
                "Waiting for the next customer";
        }

        return;
    }

    if (numberElement) {
        numberElement.textContent =
            activeToken.token_number || "N/A";
    }

    if (serviceElement) {
        serviceElement.textContent =
            `${activeToken.service || "Service"} (${activeToken.status || "ACTIVE"})`;
    }
}


// =========================================
// DISPLAY CUSTOMER TOKEN
// =========================================

function displayToken(token) {

    if (!token) return;

    const previousStatus = smartQCurrentToken
        ? smartQCurrentToken.status
        : null;

    smartQCurrentToken = {
        ...smartQCurrentToken,
        ...token
    };

    setText("tokenNumber", token.token_number || "N/A");
    setText("serviceName", token.service || "N/A");

    const statusElement =
        document.getElementById("queueStatus");

    if (statusElement) {
        statusElement.textContent = token.status || "UNKNOWN";
    }

    // EMERGENCY VERIFICATION PENDING

    if (token.status === "PENDING_VERIFICATION") {

        setText(
            "queueStatus",
            "Emergency request awaiting staff verification"
        );

        setText(
            "readyTitle",
            "Medical certificate under review"
        );

        setText(
            "readyDescription",
            "Hospital staff will review your certificate. Your emergency priority will be granted only if approved."
        );

        setText(
            "dashboardMessage",
            "Please wait for hospital staff to verify your request."
        );

        setText("peopleAhead", "--");
        setText("waitTime", "Awaiting verification");

        disableReadyButton(true);
        stopCountdown();


    // WAITING

    } else if (token.status === "WAITING") {

        setText("queueStatus", "Waiting");

        if (token.verification_status === "REJECTED") {

            setText(
                "readyTitle",
                "Emergency request not approved"
            );

            setText(
                "readyDescription",
                "Your medical certificate was not approved. Your normal token is in the regular queue."
            );

        } else if (token.verification_status === "APPROVED") {

            setText(
                "readyTitle",
                "Emergency priority approved"
            );

            setText(
                "readyDescription",
                "Your emergency priority has been approved. Please wait for your turn."
            );

        } else {

            setText(
                "readyTitle",
                "Please wait for your turn"
            );

            setText(
                "readyDescription",
                "We will notify you when your turn is approaching."
            );
        }

        disableReadyButton(true);
        stopCountdown();


    // SERVING

    } else if (token.status === "SERVING") {

        setText(
            "readyTitle",
            "Your token is being called!"
        );

        setText(
            "readyDescription",
            "Please reach the service counter."
        );

        disableReadyButton(false);

        if (previousStatus !== "SERVING") {

            const seconds = Number(
                token.ready_seconds_remaining || 120
            );

            startCountdown(seconds);

            sendBrowserNotification(
                "SMART Q - Your Turn",
                `Token ${token.token_number} is being called. Please reach the counter.`
            );

            speakMessage(
                "Your token is being called. Please reach the counter."
            );
        }


    // READY

    } else if (token.status === "READY") {

        setText("readyTitle", "Your turn is ready");

        setText(
            "readyDescription",
            "Please proceed to the service counter."
        );

        disableReadyButton(true);
        stopCountdown();


    // COMPLETED

    } else if (token.status === "COMPLETED") {

        setText("readyTitle", "Service completed");

        setText(
            "readyDescription",
            "Thank you for using SMART Q."
        );

        disableReadyButton(true);
        stopCountdown();


    // REMOVED

    } else if (token.status === "REMOVED") {

        setText(
            "readyTitle",
            "Token expired or removed"
        );

        setText(
            "readyDescription",
            "Please contact the staff for assistance."
        );

        disableReadyButton(true);
        stopCountdown();
    }
}


// =========================================
// LOAD CUSTOMER NOTIFICATION
// =========================================

async function loadTokenNotification(tokenNumber) {

    try {

        const response = await fetch(
            `${window.SMARTQ_API_BASE_URL}/notification/${encodeURIComponent(tokenNumber)}`,
            {
                method: "GET",
                headers: getCustomerHeaders()
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Unable to load notification."
            );
        }

        if (data.notification) {
            updateStatus(data.notification);
        }

    } catch (error) {

        console.error("Notification error:", error);
    }
}


// =========================================
// QUEUE REMINDER
// =========================================


function checkQueueReminder(waitMinutes, tokenNumber) {
    const preferenceElement = document.getElementById("notificationMinutes");

    const selectedMinutes = Number(
        preferenceElement?.value ||
        localStorage.getItem("smartqNotificationMinutes") ||
        10
    );

    const wait = Number(waitMinutes);

    if (
        !Number.isFinite(wait) ||
        wait < 0 ||
        ![5, 10, 20].includes(selectedMinutes)
    ) {
        return;
    }

    // Send the reminder when the estimated wait reaches
    // the customer's selected notification preference.
    if (wait > selectedMinutes) {
        return;
    }

    // Prevent duplicate reminders for this token and preference.
    const reminderKey =
        `smartqReminder_${tokenNumber}_${selectedMinutes}`;

    if (localStorage.getItem(reminderKey) === "true") {
        return;
    }

    const remainingMinutes = Math.ceil(wait);

    let message;

    if (remainingMinutes <= 0) {
        message = "Your turn is arriving now. Please get ready!";
    } else {
        message =
            `Your turn is approaching! Your estimated waiting time is about ${remainingMinutes} minute(s). Please get ready.`;
    }

    sendBrowserNotification(
        "SMART Q - Your Turn Is Approaching",
        message
    );

    speakMessage(message);

    localStorage.setItem(reminderKey, "true");
}



// =========================================
// SEND BROWSER NOTIFICATION
// =========================================

function sendBrowserNotification(title, message) {

    if (
        "Notification" in window &&
        Notification.permission === "granted"
    ) {

        new Notification(title, {
            body: message
        });
    }
}


// =========================================
// VOICE MESSAGE
// =========================================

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


// =========================================
// CUSTOMER READY CONFIRMATION
// =========================================

async function confirmReady() {

    if (
        !smartQCurrentToken ||
        !(smartQCurrentToken.token_number || smartQCurrentToken.number)
    ) {

        updateStatus("Token information is unavailable.");
        return;
    }

    const tokenNumber =
        smartQCurrentToken.token_number ||
        smartQCurrentToken.number;

    try {

        const response = await fetch(
            `${window.SMARTQ_API_BASE_URL}/ready/${encodeURIComponent(tokenNumber)}`,
            {
                method: "POST",
                headers: getCustomerHeaders()
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Unable to confirm readiness."
            );
        }

        updateStatus(
            data.message || "Your readiness has been confirmed."
        );

        await loadQueueData();

    } catch (error) {

        console.error(error);

        updateStatus(
            error.message || "Unable to confirm readiness."
        );
    }
}


// =========================================
// COUNTDOWN
// =========================================

function startCountdown(seconds) {

    stopCountdown();

    smartQReadySeconds = Math.max(
        0,
        Number(seconds) || 0
    );

    updateCountdownDisplay();

    smartQCountdownTimer = setInterval(() => {

        if (smartQReadySeconds > 0) {

            smartQReadySeconds--;

            updateCountdownDisplay();

        } else {

            stopCountdown();

            updateStatus(
                "Please wait for the staff to update your token."
            );
        }

    }, 1000);
}


function updateCountdownDisplay() {

    const minutes = Math.floor(
        smartQReadySeconds / 60
    );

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


// =========================================
// READY BUTTON CONTROL
// =========================================

function disableReadyButton(disabled) {

    const readyButton =
        document.getElementById("readyButton");

    if (readyButton) {
        readyButton.disabled = disabled;
    }
}


// =========================================
// DASHBOARD MESSAGE
// =========================================

function updateStatus(message) {

    setText("dashboardMessage", message);
}


// =========================================
// UPDATE HTML ELEMENT
// =========================================

function setText(elementId, value) {

    const element =
        document.getElementById(elementId);

    if (element) {
        element.textContent = value;
    }
}