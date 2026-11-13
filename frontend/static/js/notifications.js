
document.addEventListener("DOMContentLoaded", function () {

    const notifyButton = document.getElementById("notifyButton");
    const voiceButton = document.getElementById("voiceButton");

    // Browser notification permission
    if (notifyButton) {
        notifyButton.addEventListener("click", async function () {

            if (!("Notification" in window)) {
                alert("Your browser does not support notifications.");
                return;
            }

            const permission = await Notification.requestPermission();

            if (permission === "granted") {
                new Notification("SMART Q", {
                    body: "Notifications enabled successfully!"
                });

                document.getElementById("dashboardMessage").textContent =
                    "Browser notifications enabled.";
            } else {
                document.getElementById("dashboardMessage").textContent =
                    "Notification permission was not granted.";
            }
        });
    }

    // Voice notification
    if (voiceButton) {
        voiceButton.addEventListener("click", function () {

            if (!("speechSynthesis" in window)) {
                alert("Voice notifications are not supported in this browser.");
                return;
            }

            const message = new SpeechSynthesisUtterance(
                "Welcome to Smart Queue. Your queue information is available on your dashboard."
            );

            message.lang = "en-IN";
            message.rate = 0.9;

            window.speechSynthesis.speak(message);

            document.getElementById("dashboardMessage").textContent =
                "Voice notification played.";
        });
    }
});

function speakSmartQ(message) {
    if (!("speechSynthesis" in window)) {
        return;
    }

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(message);
    speech.lang = "en-IN";
    speech.rate = 0.9;

    window.speechSynthesis.speak(speech);
}

function sendSmartQNotification(title, message) {
    if ("Notification" in window &&
        Notification.permission === "granted") {

        new Notification(title, {
            body: message
        });
    }

    speakSmartQ(message);
}
