
window.SMARTQ_API_BASE_URL = "http://127.0.0.1:5000/api";

let smartQRefreshTimer = null;
let smartQCountdownTimer = null;
let smartQCurrentToken = null;
let smartQReadySeconds = 0;
let smartQLastNotificationStatus = "";
let smartQLastAheadCount = null;


// Request browser notification permission
async function enableSmartQNotifications() {

    if (!("Notification" in window)) {
        alert("Your browser does not support notifications.");
        return;
    }

    const permission = await Notification.requestPermission();

    if (permission === "granted") {
        alert("SMART Q notifications enabled!");
    } else {
        alert("Please allow notifications in your browser settings.");
    }
}

document.addEventListener("DOMContentLoaded", function () {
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
            "Welcome, " + (currentUser.name || "User") + "!";
    }

    const logoutButton = document.getElementById("logoutButton");

    if (logoutButton) {
        logoutButton.addEventListener("click", function () {
            localStorage.removeItem("smartqCurrentUser");
            localStorage.removeItem("smartqToken");

            clearInterval(smartQRefreshTimer);
            clearInterval(smartQCountdownTimer);

            window.location.href = "/";
        });
    }

    const readyButton = document.getElementById("readyButton");

    if (readyButton) {
        readyButton.disabled = true;

        readyButton.addEventListener("click", confirmReady);
    }

    loadQueueData();

    // Refresh token and queue information every 5 seconds.
    smartQRefreshTimer = setInterval(loadQueueData, 5000);
});


// ============================================
// LOAD USER TOKEN AND LIVE QUEUE
// ============================================

async function loadQueueData() {
    const notifyButton = document.getElementById("notifyButton");

if (notifyButton) {
    notifyButton.addEventListener("click", enableSmartQNotifications);
}
    const userToken = JSON.parse(
        localStorage.getItem("smartqToken") || "null"
    );

    if (!userToken || !userToken.number) {
        updateStatus("No token found. Please book a token.");
        disableReadyButton();
        return;
    }

    try {
        const tokenResponse = await fetch(
            `${window.SMARTQ_API_BASE_URL}/token/${encodeURIComponent(userToken.number)}`
        );

        const tokenData = await tokenResponse.json();

        if (!tokenResponse.ok) {
            throw new Error(tokenData.error || "Unable to load your token.");
        }

        smartQCurrentToken = tokenData;

        displayToken(tokenData);

        // Get the latest waiting queue.
        const queueResponse = await fetch(
            `${window.SMARTQ_API_BASE_URL}/queue`
        );

        const queueData = await queueResponse.json();

        if (!queueResponse.ok) {
            throw new Error(queueData.error || "Unable to load queue.");
        }

        const queue = queueData.queue || [];

const myWaitingToken = queue.find(item =>
    String(item.token_number) === String(userToken.number)
);

const peopleAhead = document.getElementById("peopleAhead");
const waitTime = document.getElementById("waitTime");

if (myWaitingToken) {
    if (peopleAhead) {
        peopleAhead.textContent = Math.max(
            0,
            (myWaitingToken.position || 1) - 1
        );
    }
        // Notify customer when their turn is approaching
    if (ahead <= 2 && ahead >= 0) {

        if (
            smartQLastAheadCount !== ahead &&
            "Notification" in window &&
            Notification.permission === "granted"
        ) {
            new Notification("SMART Q - Your Turn Is Approaching!", {
                body: ahead === 0
                    ? "You are next! Please be ready."
                    : ahead + " people are ahead of you. Your turn is approaching.",
                icon: "/static/images/logo.png"
            });
        }

        smartQLastAheadCount = ahead;

    } else {
        smartQLastAheadCount = null;
    }

    if (waitTime) {
        waitTime.textContent =
            (myWaitingToken.estimated_wait_minutes || 0) + " min";
    }
} else if (tokenData.status !== "WAITING") {
    if (peopleAhead) peopleAhead.textContent = "0";
    if (waitTime) waitTime.textContent = "0 min";
}

    } catch (error) {
        console.error("SMART Q loading error:", error);
        updateStatus(error.message || "Unable to load queue information.");
    }
}


// ============================================
// DISPLAY TOKEN DETAILS
// ============================================

function displayToken(token) {

    const tokenNumber = document.getElementById("tokenNumber");
    const serviceName = document.getElementById("serviceName");

    const readyTitle = document.getElementById("readyTitle");
    const readyDescription = document.getElementById("readyDescription");

    const readyButton = document.getElementById("readyButton");

    if (tokenNumber) {
        tokenNumber.textContent = token.token_number;
    }

    if (serviceName) {
        serviceName.textContent = token.service;
    }

    switch (token.status) {

        case "WAITING":

            updateStatus(
                token.emergency
                    ? "Emergency priority token. Waiting for your turn."
                    : "Your token is booked. Waiting for your turn."
            );


            if (readyTitle) {
                readyTitle.textContent = "Waiting for your turn";
            }

            if (readyDescription) {
                readyDescription.textContent =
                    "We will notify you when your turn is approaching.";
            }

            disableReadyButton();
            stopCountdown();

            break;

        case "SERVING":

            updateStatus(
                "It's your turn! Please be ready."
            );
                        if (smartQLastNotificationStatus !== "SERVING") {

                if (
                    "Notification" in window &&
                    Notification.permission === "granted"
                ) {
                    new Notification("SMART Q - It's Your Turn!", {
                        body: "Your token has been called. Please be ready!"
                    });
                }

                // Voice announcement if enabled
                if (
                    localStorage.getItem("smartqVoiceEnabled") === "true" &&
                    "speechSynthesis" in window
                ) {
                    const message = new SpeechSynthesisUtterance(
                        "Attention! Your token has been called. Please be ready."
                    );

                    window.speechSynthesis.speak(message);
                }

                smartQLastNotificationStatus = "SERVING";
            }

            if (readyTitle) {
                readyTitle.textContent = "Your turn has arrived!";
            }

            if (readyDescription) {
                readyDescription.textContent =
                    "Click I'm Ready within 2 minutes to confirm your availability.";
            }

            if (readyButton) {
                readyButton.disabled = false;
                readyButton.textContent = "I'm Ready";
            }

            startCountdown(token.ready_seconds_remaining);

            break;

        case "READY":

            updateStatus(
                "You confirmed that you are ready. Please proceed to the service counter."
            );

            if (readyTitle) {
                readyTitle.textContent = "You're marked as READY!";
            }

            if (readyDescription) {
                readyDescription.textContent =
                    "Please proceed to the service counter.";
            }

            disableReadyButton();
            stopCountdown();

            if (readyButton) {
                readyButton.textContent = "You're Ready!";
            }

            break;

        case "REMOVED":

            updateStatus(
                "Your token was removed because the 2-minute response time expired."
            );

            if (readyTitle) {
                readyTitle.textContent = "Response time expired";
            }

            if (readyDescription) {
                readyDescription.textContent =
                    "Your token is no longer active. Please book another token.";
            }

            disableReadyButton();
            stopCountdown();

            break;

        case "COMPLETED":

            updateStatus("Your service has been completed.");

            if (readyTitle) {
                readyTitle.textContent = "Service completed";
            }

            if (readyDescription) {
                readyDescription.textContent =
                    "Thank you for using SMART Q.";
            }

            disableReadyButton();
            stopCountdown();

            break;

        default:

            updateStatus("Token status: " + token.status);

            disableReadyButton();
            stopCountdown();
    }
}


// ============================================
// TWO-MINUTE COUNTDOWN
// ============================================

function startCountdown(seconds) {
    smartQReadySeconds = Math.max(0, Number(seconds) || 0);

    const countdown = document.getElementById("countdown");

    clearInterval(smartQCountdownTimer);

    if (smartQReadySeconds <= 0) {
        if (countdown) countdown.textContent = "00:00";
        disableReadyButton();
        updateStatus("Your response time has expired. Checking token status...");
        return;
    }

    updateCountdownDisplay();

    smartQCountdownTimer = setInterval(function () {
        smartQReadySeconds--;

        updateCountdownDisplay();

        if (smartQReadySeconds <= 0) {
            stopCountdown();
            disableReadyButton();

            updateStatus(
                "Your 2-minute response time has expired. Checking token status..."
            );

            loadQueueData();
        }
    }, 1000);
}


function updateCountdownDisplay() {
    const countdown = document.getElementById("countdown");

    if (!countdown) return;

    const minutes = Math.floor(smartQReadySeconds / 60);
    const seconds = smartQReadySeconds % 60;

    countdown.textContent =
        String(minutes).padStart(2, "0") + ":" +
        String(seconds).padStart(2, "0");
}


function stopCountdown() {
    clearInterval(smartQCountdownTimer);
    smartQCountdownTimer = null;
    smartQReadySeconds = 0;

    const countdown = document.getElementById("countdown");

    if (countdown) {
        countdown.textContent = "00:00";
    }
}


// ============================================
// I'M READY BUTTON
// ============================================

async function confirmReady() {
    if (!smartQCurrentToken ||
        smartQCurrentToken.status !== "SERVING" ||
        smartQReadySeconds <= 0) {
        return;
    }

    const readyButton = document.getElementById("readyButton");

    if (readyButton) {
        readyButton.disabled = true;
        readyButton.textContent = "Confirming...";
    }

    try {
        const response = await fetch(
            `${window.SMARTQ_API_BASE_URL}/ready/${encodeURIComponent(smartQCurrentToken.token_number)}`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Ready confirmation failed.");
        }

        smartQCurrentToken.status = "READY";

        stopCountdown();

        updateStatus(
            "You are marked as READY! Please proceed to the service counter."
        );

    } catch (error) {
        updateStatus(error.message);

        // Refresh from backend to check the actual token status.
        await loadQueueData();

    } finally {
        if (readyButton && smartQCurrentToken?.status === "READY") {
            readyButton.textContent = "You're Ready!";
            readyButton.disabled = true;
        }
    }
}


// ============================================
// HELPER FUNCTIONS
// ============================================

function updateStatus(message) {
    const queueStatus = document.getElementById("queueStatus");

    if (queueStatus) {
        queueStatus.textContent = message;
    }
}


function disableReadyButton() {
    const readyButton = document.getElementById("readyButton");

    if (readyButton) {
        readyButton.disabled = true;
    }
}
