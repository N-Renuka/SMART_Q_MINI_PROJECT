
let smartQVoiceEnabled = false;

function speakSmartQ(message) {
    if (!smartQVoiceEnabled) return;

    if (!("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(message);
    speech.lang = "en-IN";
    speech.rate = 0.9;

    window.speechSynthesis.speak(speech);
}

async function enableSmartQNotifications() {
    const message = document.getElementById("notificationMessage");

    if (!("Notification" in window)) {
        message.textContent =
            "Your browser does not support notifications.";
        return;
    }

    try {
        const permission = await Notification.requestPermission();

        if (permission === "granted") {
            message.textContent = "Browser notifications enabled!";
        } else {
            message.textContent =
                "Please allow notifications in your browser settings.";
        }
    } catch (error) {
        message.textContent = "Unable to enable notifications.";
        console.error(error);
    }
}

function enableSmartQVoice() {
    if (!("speechSynthesis" in window)) {
        document.getElementById("notificationMessage").textContent =
            "Your browser does not support voice assistance.";
        return;
    }

    smartQVoiceEnabled = true;

    document.getElementById("notificationMessage").textContent =
        "Voice assistance enabled successfully!";

    speakSmartQ(
        "Welcome to Smart Queue. Voice assistance is now enabled."
    );
}

function sendSmartQNotification(title, message) {
    if (
        "Notification" in window &&
        Notification.permission === "granted"
    ) {
        try {
            new Notification(title, {
                body: message
            });
        } catch (error) {
            console.error("Notification error:", error);
        }
    }

    speakSmartQ(message);
}

document.addEventListener("DOMContentLoaded", function () {
    document.getElementById("notifyButton")
        .addEventListener("click", enableSmartQNotifications);

    document.getElementById("voiceButton")
        .addEventListener("click", enableSmartQVoice);
});