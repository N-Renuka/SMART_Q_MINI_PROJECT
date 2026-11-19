
const API_BASE_URL = "http://127.0.0.1:5000/api";

document.addEventListener("DOMContentLoaded", function () {

    // =========================
    // CUSTOMER LOGIN
    // =========================

    const loginForm = document.getElementById("loginForm");

    if (loginForm) {

        loginForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            const email = document.getElementById("email").value.trim();
            const password = document.getElementById("password").value;
            const message = document.getElementById("loginMessage");

            message.textContent = "Logging in...";

            try {

                const response = await fetch(`${API_BASE_URL}/login`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        email,
                        password
                    })
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.error || "Login failed.");
                }

                // Support both backend ID field names.

                const userId = data.user_id || data.id;

                if (!userId) {
                    throw new Error(
                        "User ID was not received from the server."
                    );
                }

                // Clear previous customer data in this tab.

                sessionStorage.removeItem("smartqCurrentUser");
                sessionStorage.removeItem("smartqToken");

                // Save the logged-in customer in this tab only.

                sessionStorage.setItem(
                    "smartqCurrentUser",
                    JSON.stringify({
                        id: userId,
                        user_id: userId,
                        name: data.name,
                        email: data.email,
                        phone: data.phone
                    })
                );

                message.textContent = "Login successful!";

                window.location.href = "/booking";

            } catch (error) {

                message.textContent = error.message;

            }

        });

    }


    // =========================
    // CUSTOMER REGISTRATION
    // =========================

    const registerForm = document.getElementById("registerForm");

    if (registerForm) {

        registerForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            const name = document.getElementById("name").value.trim();

            const email = document.getElementById("regEmail").value.trim();

            const phone = document.getElementById("phone").value.trim();

            const password = document.getElementById("regPassword").value;

            const message = document.getElementById("registerMessage");

            message.textContent = "Creating your account...";

            try {

                const response = await fetch(`${API_BASE_URL}/register`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        name,
                        email,
                        phone,
                        password
                    })
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.error || "Registration failed."
                    );
                }

                message.textContent =
                    "Registration successful! Please log in.";

                registerForm.reset();

                setTimeout(function () {
                    window.location.href = "/login";
                }, 1200);

            } catch (error) {

                message.textContent = error.message;

            }

        });

    }

});
