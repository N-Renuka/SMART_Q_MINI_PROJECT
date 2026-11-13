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

                // Store backend user information.
                // This is only for keeping the logged-in user
                // available between frontend pages.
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

        const token = JSON.parse(
            localStorage.getItem("smartqToken") || "null"
        );

        if (token) {
            document.getElementById("tokenNumber").textContent =
                token.number;

            document.getElementById("serviceName").textContent =
                token.service;

            document.getElementById("peopleAhead").textContent =
                token.peopleAhead;

            document.getElementById("waitTime").textContent =
                token.waitTime + " min";

            document.getElementById("visitLocation").textContent =
                "Location: " + token.location;

            document.getElementById("visitDateDisplay").textContent =
                "Visit date: " + token.visitDate;

            document.getElementById("queueStatus").textContent =
                "Your token has been booked. Waiting for your turn.";

            document.getElementById("readyButton").disabled = false;
        }


        // =========================
        // READY BUTTON
        // =========================

        const readyButton =
            document.getElementById("readyButton");

        if (readyButton) {
            readyButton.addEventListener("click", function () {

                document.getElementById("dashboardMessage").textContent =
                    "You confirmed that you are ready.";
            });
        }
    }


    // =========================
    // LOGOUT
    // =========================

    const logoutButton =
        document.getElementById("logoutButton");

    if (logoutButton) {
        logoutButton.addEventListener("click", function () {

            localStorage.removeItem("smartqCurrentUser");

            window.location.href = "index.html";
        });
    }
});