// SMART Q frontend
// Connected to Flask backend

const API_BASE_URL = "http://127.0.0.1:5000/api";

document.addEventListener("DOMContentLoaded", function () {

    // =========================
    // REGISTRATION
    // =========================

    const registerForm = document.getElementById("registerForm");

    if (registerForm) {
        registerForm.addEventListener("submit", async function (event) {
            event.preventDefault();

            const user = {
                name: document.getElementById("name").value.trim(),
                email: document.getElementById("regEmail").value.trim().toLowerCase(),
                phone: document.getElementById("phone").value.trim(),
                password: document.getElementById("regPassword").value
            };

            const message = document.getElementById("registerMessage");

            try {
                const response = await fetch(
                    `${API_BASE_URL}/register`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify(user)
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    message.textContent =
                        data.error || "Registration failed.";
                    return;
                }

                message.textContent =
                    "Registration successful! Redirecting to login...";

                setTimeout(() => {
                    window.location.href = "login.html";
                }, 1200);

            } catch (error) {
                console.error("Registration error:", error);

                message.textContent =
                    "Cannot connect to SMART Q backend.";
            }
        });
    }


    // =========================
    // LOGIN
    // =========================

    const loginForm = document.getElementById("loginForm");

    if (loginForm) {
        loginForm.addEventListener("submit", async function (event) {
            event.preventDefault();

            const email = document
                .getElementById("email")
                .value
                .trim()
                .toLowerCase();

            const password =
                document.getElementById("password").value;

            const message =
                document.getElementById("loginMessage");

            try {
                const response = await fetch(
                    `${API_BASE_URL}/login`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            email: email,
                            password: password
                        })
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    message.textContent =
                        data.error || "Invalid login.";
                    return;
                }

                localStorage.setItem(
                    "smartqCurrentUser",
                    JSON.stringify({
                        user_id: data.user_id,
                        name: data.name,
                        email: data.email,
                        phone: data.phone
                    })
                );

                window.location.href = "dashboard.html";

            } catch (error) {
                console.error("Login error:", error);

                message.textContent =
                    "Cannot connect to SMART Q backend.";
            }
        });
    }


    // =========================
    // DASHBOARD
    // =========================

    const welcomeMessage =
        document.getElementById("welcomeMessage");

    if (welcomeMessage) {

        const currentUser = JSON.parse(
            localStorage.getItem("smartqCurrentUser") || "null"
        );

        if (!currentUser) {
            window.location.href = "login.html";
            return;
        }

        welcomeMessage.textContent =
            "Welcome, " + currentUser.name + "!";

        loadQueueData(currentUser);
    }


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
            `${API_BASE_URL}/queue`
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

        if (userToken) {

            myToken = queue.find(
                token =>
                    token.token_number === userToken.number
            );
        }


        // =========================
        // DISPLAY USER TOKEN
        // =========================

        if (myToken) {

            document.getElementById("tokenNumber").textContent =
                myToken.token_number;

            document.getElementById("serviceName").textContent =
                myToken.service;

            document.getElementById("peopleAhead").textContent =
                myToken.position - 1;

            document.getElementById("waitTime").textContent =
                myToken.estimated_wait_minutes + " min";

            document.getElementById("queueStatus").textContent =
                "Your token is waiting in the queue.";

            if (myToken.emergency) {

                document.getElementById("queueStatus").textContent =
                    "Emergency priority token.";

            }
        }


        // =========================
        // TOKEN NOT FOUND
        // =========================

        else if (userToken) {

            document.getElementById("tokenNumber").textContent =
                userToken.number;

            document.getElementById("serviceName").textContent =
                userToken.service;

            document.getElementById("peopleAhead").textContent =
                "-";

            document.getElementById("waitTime").textContent =
                "-";

            document.getElementById("queueStatus").textContent =
                "Your token is not currently waiting in the queue.";
        }


    } catch (error) {

        console.error("Queue loading error:", error);

        document.getElementById("queueStatus").textContent =
            "Unable to load queue information.";
    }
}