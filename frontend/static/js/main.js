
// =========================
// SMART Q BACKEND CONFIGURATION
// =========================

window.SMARTQ_API_BASE_URL = "http://127.0.0.1:5000/api";

document.addEventListener("DOMContentLoaded", function () {

    // =========================
    // GET CURRENT USER
    // =========================

    const currentUser = JSON.parse(
        localStorage.getItem("smartqCurrentUser") || "null"
    );

    if (!currentUser) {
        window.location.href = "login.html";
        return;
    }

    // =========================
    // WELCOME MESSAGE
    // =========================

    const welcomeMessage =
        document.getElementById("welcomeMessage");

    if (welcomeMessage) {
        welcomeMessage.textContent =
            "Welcome, " + (currentUser.name || "User") + "!";
    }

    // =========================
    // LOAD QUEUE DATA
    // =========================

    loadQueueData(currentUser);

    // =========================
    // LOGOUT
    // =========================

    const logoutButton =
        document.getElementById("logoutButton");

    if (logoutButton) {

        logoutButton.addEventListener("click", function () {

            localStorage.removeItem("smartqCurrentUser");
            localStorage.removeItem("smartqToken");

            window.location.href = "index.html";
        });
    }

});


// =====================================================
// LOAD REAL QUEUE DATA FROM BACKEND
// =====================================================

async function loadQueueData(currentUser) {

    try {

        const response = await fetch(
            `${window.SMARTQ_API_BASE_URL}/queue`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Unable to load queue."
            );
        }

        const queue = data.queue || [];

        const userToken = JSON.parse(
            localStorage.getItem("smartqToken") || "null"
        );

        let myToken = null;

        // =========================
        // FIND USER TOKEN
        // =========================

        if (userToken) {

            myToken = queue.find(item =>
                String(item.token_number) ===
                String(userToken.number)
            );
        }

        // =========================
        // DISPLAY TOKEN
        // =========================

        if (myToken) {

            const tokenNumber =
                document.getElementById("tokenNumber");

            const serviceName =
                document.getElementById("serviceName");

            const peopleAhead =
                document.getElementById("peopleAhead");

            const waitTime =
                document.getElementById("waitTime");

            const visitLocation =
                document.getElementById("visitLocation");

            const visitDateDisplay =
                document.getElementById("visitDateDisplay");

            if (tokenNumber) {
                tokenNumber.textContent = myToken.token_number;
            }

            if (serviceName) {
                serviceName.textContent = myToken.service;
            }

            if (peopleAhead) {
                peopleAhead.textContent =
                    Math.max(0, (myToken.position || 1) - 1);
            }

            if (waitTime) {
                waitTime.textContent =
                    (myToken.estimated_wait_minutes ??
                     myToken.waiting_time_minutes ?? 0) + " min";
            }

            if (visitLocation) {
                visitLocation.textContent =
                    "Location: " +
                    (myToken.center || myToken.location || "Not specified");
            }

            if (visitDateDisplay) {
                visitDateDisplay.textContent =
                    "Visit date: " +
                    (myToken.visitDate || myToken.visit_date || "Today");
            }

            // =========================
            // QUEUE STATUS
            // =========================

            const queueStatus =
                document.getElementById("queueStatus");

            if (queueStatus) {

                if (myToken.status === "CALLED") {

                    queueStatus.textContent =
                        "Your token has been called! Please get ready.";

                } else if (myToken.emergency) {

                    queueStatus.textContent =
                        "Emergency priority token.";

                } else {

                    queueStatus.textContent =
                        "Your token is booked. Waiting for your turn.";
                }
            }

            // =========================
            // READY BUTTON
            // =========================

            const readyButton =
                document.getElementById("readyButton");

            if (readyButton) {

                const isCalled =
                    myToken.status === "CALLED" ||
                    Number(myToken.ready_seconds_remaining) > 0;

                readyButton.disabled = !isCalled;
            }

        }

        // =========================
        // TOKEN NOT FOUND IN QUEUE
        // =========================

        else if (userToken) {

            const tokenNumber =
                document.getElementById("tokenNumber");

            const serviceName =
                document.getElementById("serviceName");

            const peopleAhead =
                document.getElementById("peopleAhead");

            const waitTime =
                document.getElementById("waitTime");

            const queueStatus =
                document.getElementById("queueStatus");

            if (tokenNumber) {
                tokenNumber.textContent = userToken.number || "-";
            }

            if (serviceName) {
                serviceName.textContent = userToken.service || "-";
            }

            if (peopleAhead) {
                peopleAhead.textContent = "-";
            }

            if (waitTime) {
                waitTime.textContent = "-";
            }

            if (queueStatus) {
                queueStatus.textContent =
                    "Your token is not currently waiting in the queue.";
            }

            const readyButton =
                document.getElementById("readyButton");

            if (readyButton) {
                readyButton.disabled = true;
            }
        }

    } catch (error) {

        console.error("Queue loading error:", error);

        const queueStatus =
            document.getElementById("queueStatus");

        if (queueStatus) {
            queueStatus.textContent =
                "Unable to load queue information.";
        }
    }
}
