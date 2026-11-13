
// SMART Q frontend demonstration
// This localStorage authentication is temporary.
// Renuka will replace it with backend authentication.

document.addEventListener("DOMContentLoaded", function () {

    // Registration
    const registerForm = document.getElementById("registerForm");

    if (registerForm) {
        registerForm.addEventListener("submit", function (event) {
            event.preventDefault();

            const user = {
                name: document.getElementById("name").value.trim(),
                email: document.getElementById("regEmail").value.trim().toLowerCase(),
                phone: document.getElementById("phone").value.trim(),
                password: document.getElementById("regPassword").value
            };

            const users = JSON.parse(localStorage.getItem("smartqUsers") || "[]");

            if (users.some(item => item.email === user.email)) {
                document.getElementById("registerMessage").textContent =
                    "This email is already registered.";
                return;
            }

            users.push(user);
            localStorage.setItem("smartqUsers", JSON.stringify(users));

            document.getElementById("registerMessage").textContent =
                "Registration successful! Redirecting to login...";

            setTimeout(() => {
                window.location.href = "login.html";
            }, 1200);
        });
    }

    // Login
    const loginForm = document.getElementById("loginForm");

    if (loginForm) {
        loginForm.addEventListener("submit", function (event) {
            event.preventDefault();

            const email = document.getElementById("email").value.trim().toLowerCase();
            const password = document.getElementById("password").value;

            const users = JSON.parse(localStorage.getItem("smartqUsers") || "[]");

            const matchedUser = users.find(user =>
                user.email === email && user.password === password
            );

            if (!matchedUser) {
                document.getElementById("loginMessage").textContent =
                    "Invalid email or password. Please register first.";
                return;
            }

            localStorage.setItem("smartqCurrentUser", JSON.stringify({
                name: matchedUser.name,
                email: matchedUser.email
            }));

            window.location.href = "dashboard.html";
        });
    }

    // Dashboard
    const welcomeMessage = document.getElementById("welcomeMessage");

    if (welcomeMessage) {
        const currentUser = JSON.parse(
            localStorage.getItem("smartqCurrentUser") || "null"
        );

        if (!currentUser) {
            window.location.href = "login.html";
            return;
        }

        welcomeMessage.textContent = "Welcome, " + currentUser.name + "!";

        const token = JSON.parse(
            localStorage.getItem("smartqToken") || "null"
        );

        if (token) {
            document.getElementById("tokenNumber").textContent = token.number;
            document.getElementById("serviceName").textContent = token.service;
            document.getElementById("peopleAhead").textContent = token.peopleAhead;
            document.getElementById("waitTime").textContent = token.waitTime + " min";
            document.getElementById("visitLocation").textContent =
                "Location: " + token.location;
            document.getElementById("visitDateDisplay").textContent =
                "Visit date: " + token.visitDate;
            document.getElementById("queueStatus").textContent =
                "Your token has been booked. Waiting for your turn.";
            document.getElementById("readyButton").disabled = false;
        }

        // Demo readiness interaction only
        const readyButton = document.getElementById("readyButton");

        readyButton.addEventListener("click", function () {
            document.getElementById("dashboardMessage").textContent =
                "You confirmed that you are ready. In the full system, the backend will manage your response timer.";
        });
    }

    // Logout
    const logoutButton = document.getElementById("logoutButton");

    if (logoutButton) {
        logoutButton.addEventListener("click", function () {
            localStorage.removeItem("smartqCurrentUser");
            window.location.href = "index.html";
        });
    }
});
