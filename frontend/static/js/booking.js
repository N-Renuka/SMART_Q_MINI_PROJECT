
document.addEventListener("DOMContentLoaded", function () {

    const bookingForm = document.getElementById("bookingForm");

    if (!bookingForm) return;

    // Prevent selecting a past date
    const dateInput = document.getElementById("visitDate");
    const today = new Date();
    const localToday = new Date(
        today.getTime() - today.getTimezoneOffset() * 60000
    ).toISOString().split("T")[0];

    dateInput.min = localToday;

    bookingForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const currentUser = JSON.parse(
            localStorage.getItem("smartqCurrentUser") || "null"
        );

        if (!currentUser) {
            alert("Please login before booking your token.");
            window.location.href = "login.html";
            return;
        }

        const service = document.getElementById("service").value;
        const location = document.getElementById("location").value.trim();
        const visitDate = dateInput.value;
        const startingAddress =
            document.getElementById("startingAddress").value.trim();
        const emergency = document.getElementById("emergency").checked;

        if (!service || !location || !visitDate || !startingAddress) {
            document.getElementById("bookingMessage").textContent =
                "Please fill in all required fields.";
            return;
        }

        // DEMO ONLY: Token generation will be handled by Renuka's backend.
        const token = {
            number: "SQ" + Math.floor(1000 + Math.random() * 9000),
            service: service,
            location: location,
            visitDate: visitDate,
            startingAddress: startingAddress,
            emergencyRequested: emergency,
            peopleAhead: 4,
            waitTime: 20,
            status: "Booked",
            createdAt: new Date().toISOString()
        };

        localStorage.setItem("smartqToken", JSON.stringify(token));

        document.getElementById("bookingMessage").textContent =
            "Demo token generated! Opening your dashboard...";

        setTimeout(function () {
            window.location.href = "dashboard.html";
        }, 1000);
    });
});
