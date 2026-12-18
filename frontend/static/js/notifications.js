
document.addEventListener("DOMContentLoaded", function () {

  const currentUser = JSON.parse(
    sessionStorage.getItem("smartqCurrentUser") || "null"
);

    if (!currentUser) {
        window.location.href = "/login";
        return;
    }

    const notificationList =
        document.getElementById("notificationList");

    const notificationMessage =
        document.getElementById("notificationMessage");

    async function loadNotifications() {

        try {

            const response = await fetch(
                `${window.SMARTQ_API_BASE_URL || "http://127.0.0.1:5000/api"}/notifications`
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "Unable to load notifications."
                );
            }

            const notifications = data.notifications || [];

            if (!notificationList) return;

            notificationList.innerHTML = "";

            if (notifications.length === 0) {

                notificationList.textContent =
                    "You have no notifications yet.";

                return;
            }

            notifications.forEach(notification => {

                const item = document.createElement("div");

                item.className = "notification-item";

                const heading = document.createElement("h3");
                heading.textContent =
                    notification.title || "SMART Q Notification";

                const message = document.createElement("p");
                message.textContent =
                    notification.message || notification.text || "";

                const date = document.createElement("small");
                date.textContent =
                    notification.created_at || "";

                item.append(heading, message, date);

                notificationList.appendChild(item);
            });

        } catch (error) {

            console.error("Notification error:", error);

            if (notificationMessage) {
                notificationMessage.textContent =
                    "Unable to load notifications.";
            }
        }
    }

    loadNotifications();

});
