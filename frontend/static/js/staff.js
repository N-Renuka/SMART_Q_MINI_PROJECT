
const STAFF_API = "http://127.0.0.1:5000/api";

let staffRefreshTimer = null;
let countdownTimer = null;
let activeToken = null;
let remainingSeconds = 0;

document.addEventListener("DOMContentLoaded", function () {

    const callButton = document.getElementById("callNextButton");
    const completeButton = document.getElementById("completeButton");

    callButton.addEventListener("click", callNextToken);
    completeButton.addEventListener("click", completeCurrentToken);

    loadStaffQueue();

    // Check the queue regularly, including token expiry.
    staffRefreshTimer = setInterval(loadStaffQueue, 2000);
});


async function loadStaffQueue() {

    try {
        const response = await fetch(`${STAFF_API}/queue`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load queue.");
        }

        displayWaitingQueue(data.queue || []);
        displayActiveToken(data.active_token);

    } catch (error) {
        showMessage(error.message);
    }
}


function displayWaitingQueue(queue) {

    const queueList = document.getElementById("queueList");

    document.getElementById("waitingCount").textContent = queue.length;

    document.getElementById("emergencyCount").textContent =
        queue.filter(token => token.emergency).length;

    document.getElementById("nextToken").textContent =
        queue.length ? queue[0].token_number : "--";

    if (queue.length === 0) {
        queueList.textContent = "No waiting tokens.";
        return;
    }

    queueList.innerHTML = "";

    queue.forEach(token => {

        const item = document.createElement("div");
        item.className = "queue-item";

        const details = document.createElement("span");
        details.textContent =
            `${token.token_number} - ${token.service}`;

        const priority = document.createElement("strong");
        priority.textContent =
            token.emergency ? "EMERGENCY" : "NORMAL";

        item.appendChild(details);
        item.appendChild(priority);

        queueList.appendChild(item);
    });
}


function displayActiveToken(token) {

    const currentToken = document.getElementById("currentToken");
    const currentService = document.getElementById("currentService");
    const currentStatus = document.getElementById("currentStatus");
    const callButton = document.getElementById("callNextButton");
    const completeButton = document.getElementById("completeButton");

    if (!token) {

        activeToken = null;

        currentToken.textContent = "No Active Token";
        currentService.textContent = "--";
        currentStatus.textContent = "Waiting";

        callButton.disabled = false;
        completeButton.disabled = true;

        stopCountdown();

        return;
    }

    activeToken = token;

    currentToken.textContent = token.token_number;
    currentService.textContent = token.service;
    currentStatus.textContent = token.status;

    callButton.disabled = true;

    if (token.status === "SERVING") {

        completeButton.disabled = true;

        if (countdownTimer === null) {
            startCountdown(token.ready_seconds_remaining);
        }

    } else if (token.status === "READY") {

        stopCountdown();
        completeButton.disabled = false;

    }
}


async function callNextToken() {

    const callButton = document.getElementById("callNextButton");

    callButton.disabled = true;

    try {

        const response = await fetch(`${STAFF_API}/serve-next`, {
            method: "POST"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to call next token.");
        }

        showMessage(
            "Now serving token " + data.token.token_number
        );

        await loadStaffQueue();

    } catch (error) {

        showMessage(error.message);

    } finally {

        callButton.disabled = false;
        await loadStaffQueue();
    }
}


async function completeCurrentToken() {

    if (!activeToken || activeToken.status !== "READY") {
        return;
    }

    const completeButton = document.getElementById("completeButton");

    completeButton.disabled = true;

    try {

        const response = await fetch(
            `${STAFF_API}/complete/${encodeURIComponent(activeToken.token_number)}`,
            {
                method: "POST"
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to complete service.");
        }

        stopCountdown();

        if (data.next_token) {
            showMessage(
                "Service completed. Now serving " +
                data.next_token.token_number
            );
        } else {
            showMessage(
                "Service completed. No more waiting tokens."
            );
        }

        await loadStaffQueue();

    } catch (error) {

        showMessage(error.message);
        await loadStaffQueue();
    }
}


function startCountdown(seconds) {

    remainingSeconds = Math.max(0, Number(seconds) || 0);

    updateCountdown();

    countdownTimer = setInterval(function () {

        remainingSeconds--;

        updateCountdown();

        if (remainingSeconds <= 0) {
            stopCountdown();
            showMessage("Response time expired. Checking next token...");
            loadStaffQueue();
        }

    }, 1000);
}


function updateCountdown() {

    const countdown = document.getElementById("currentCountdown");

    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = remainingSeconds % 60;

    countdown.textContent =
        String(minutes).padStart(2, "0") + ":" +
        String(seconds).padStart(2, "0");
}


function stopCountdown() {

    clearInterval(countdownTimer);

    countdownTimer = null;
    remainingSeconds = 0;

    document.getElementById("currentCountdown").textContent = "--:--";
}


function showMessage(message) {

    document.getElementById("staffMessage").textContent = message;
}
