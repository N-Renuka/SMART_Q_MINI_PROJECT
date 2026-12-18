document.addEventListener("DOMContentLoaded", function () {

    const loginForm = document.getElementById("staffLoginForm");
    const message = document.getElementById("staffLoginMessage");

    loginForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const username = document.getElementById("staffUsername").value;
        const password = document.getElementById("staffPassword").value;

        message.textContent = "Checking login...";

        try {

            const response = await fetch("/staff-login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    username: username,
                    password: password
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Login failed.");
            }

            window.location.href = "/staff";

        } catch (error) {

            message.textContent = error.message;
        }
    });

});