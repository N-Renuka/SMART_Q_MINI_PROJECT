const API_BASE_URL = "http://127.0.0.1:5000/api";

document.addEventListener("DOMContentLoaded", function () {

    const bookingForm = document.getElementById("bookingForm");

    if (!bookingForm) {
        return;
    }

    // Set today's date as the minimum visit date.
    const visitDate = document.getElementById("visitDate");

    const today = new Date();

    const localToday = new Date(
        today.getTime() - today.getTimezoneOffset() * 60000
    ).toISOString().split("T")[0];

    visitDate.min = localToday;


    // =========================
    // BOOK TOKEN
    // =========================

    bookingForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const currentUser = JSON.parse(
            localStorage.getItem("smartqCurrentUser") || "null"
        );

        // User must be logged in.
        if (!currentUser || !currentUser.user_id) {

            document.getElementById("bookingMessage").textContent =
                "Please login before booking your token.";

            setTimeout(function () {
                window.location.href = "login.html";
            }, 1000);

            return;
        }


        const service =
            document.getElementById("service").value;

        const location =
            document.getElementById("location").value.trim();

        const visitDateValue =
            document.getElementById("visitDate").value;

        const startingAddress =
            document.getElementById("startingAddress").value.trim();

        const emergency =
            document.getElementById("emergency").checked;


        if (!service || !location || !visitDateValue ||
            !startingAddress) {

            document.getElementById("bookingMessage").textContent =
                "Please fill in all required fields.";

            return;
        }


        const bookingData = {

            user_id: currentUser.user_id,

            service: service,

            emergency: emergency

        };


        const message =
            document.getElementById("bookingMessage");

        message.textContent =
            "Booking your token...";


        try {

            const response = await fetch(
                `${API_BASE_URL}/book-token`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify(bookingData)
                }
            );


            const data = await response.json();


            if (!response.ok) {

                message.textContent =
                    data.error || "Token booking failed.";

                return;
            }


            // Store backend token information
            // for the dashboard.
            const token = {

                number: data.token_number,

                service: data.service,

                location: location,

                visitDate: visitDateValue,

                startingAddress: startingAddress,

                emergency: data.emergency,

                status: data.status,

                peopleAhead: 0,

                waitTime: 0

            };


            localStorage.setItem(
                "smartqToken",
                JSON.stringify(token)
            );


            message.textContent =
                `Token ${data.token_number} booked successfully! Redirecting...`;


            setTimeout(function () {

                window.location.href =
                    "dashboard.html";

            }, 1000);


        } catch (error) {

            console.error("Booking error:", error);

            message.textContent =
                "Cannot connect to SMART Q backend.";

        }

    });

});