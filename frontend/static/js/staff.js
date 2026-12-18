
const STAFF_API = "http://127.0.0.1:5000/api";

let staffRefreshTimer = null;
let emergencyRefreshTimer = null;
let countdownTimer = null;
let activeToken = null;
let remainingSeconds = 0;
let isLoadingQueue = false;
let isLoadingEmergency = false;

let selectedStaffService = "";
let queueReloadRequested = false;


// =========================================
// SAFE API RESPONSE HANDLER
// =========================================

async function readApiResponse(response) {
    const contentType = response.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
        const errorText = await response.text();

        console.error("Non-JSON response:", {
            status: response.status,
            url: response.url,
            response: errorText.substring(0, 1000)
        });

        throw new Error(
            `Server returned HTML instead of JSON. HTTP ${response.status}. Check Console.`
        );
    }

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.error || data.message || `Request failed: HTTP ${response.status}`
        );
    }

    return data;
}


// =========================================
// PAGE INITIALIZATION
// =========================================

document.addEventListener("DOMContentLoaded", function () {

    const callButton = document.getElementById("callNextButton");
    const completeButton = document.getElementById("completeButton");

    if (!callButton || !completeButton) {
        console.error("Staff dashboard buttons not found.");
        return;
    }

    callButton.addEventListener("click", callNextToken);
    completeButton.addEventListener("click", completeCurrentToken);

    loadStaffQueue();
    loadEmergencyRequests();

    staffRefreshTimer = setInterval(loadStaffQueue, 2000);
    emergencyRefreshTimer = setInterval(loadEmergencyRequests, 5000);
});


// =========================================
// GET SELECTED SERVICE
// =========================================

function getSelectedService() {
    const selector = document.getElementById("assignedServiceSelect");

    if (selector && selector.value) {
        return selector.value;
    }

    return selectedStaffService;
}


// =========================================
// LOAD STAFF QUEUE
// =========================================

async function loadStaffQueue() {

    if (isLoadingQueue) {
        queueReloadRequested = true;
        return;
    }

    isLoadingQueue = true;
    queueReloadRequested = false;

    const requestedService = selectedStaffService;

    try {

        let url = `${STAFF_API}/staff/queue`;

        if (requestedService) {
            url += `?service=${encodeURIComponent(requestedService)}`;
        }

        const response = await fetch(url, {
            method: "GET",
            credentials: "same-origin",
            headers: {
                "Accept": "application/json"
            }
        });

        const data = await readApiResponse(response);

        // Ignore an outdated response if the staff member
        // changed the selected service while the request was running.
        if (
            requestedService &&
            requestedService !== selectedStaffService
        ) {
            return;
        }

        if (!selectedStaffService && data.selected_service) {
            selectedStaffService = data.selected_service;
        }

        displayAssignedServices(
            data.assigned_services || [],
            data.selected_service || selectedStaffService
        );

        displayWaitingQueue(data.queue || []);
        displayActiveToken(data.active_token);

    } catch (error) {

        console.error("Staff queue error:", error);
        showMessage(error.message);

    } finally {

        isLoadingQueue = false;

        if (queueReloadRequested) {
            queueReloadRequested = false;
            loadStaffQueue();
        }
    }
}


// =========================================
// DISPLAY ASSIGNED SERVICES DROPDOWN
// =========================================

function displayAssignedServices(services, selectedService) {

    const element = document.getElementById("assignedServices");

    if (!element) return;

    if (services.length === 0) {
        element.textContent = "No services assigned";
        selectedStaffService = "";
        return;
    }

    // Keep the current selection if it is still assigned.
    if (
        selectedService &&
        services.some(service =>
            service.toLowerCase() === selectedService.toLowerCase()
        )
    ) {
        selectedStaffService = services.find(service =>
            service.toLowerCase() === selectedService.toLowerCase()
        );
    } else if (
        !selectedStaffService ||
        !services.some(service =>
            service.toLowerCase() === selectedStaffService.toLowerCase()
        )
    ) {
        selectedStaffService = services[0];
    }

    element.innerHTML = "";

    const label = document.createElement("label");
    label.textContent = "Select Service: ";
    label.htmlFor = "assignedServiceSelect";

    const selector = document.createElement("select");
    selector.id = "assignedServiceSelect";
    selector.className = "staff-service-select";

    services.forEach(service => {

        const option = document.createElement("option");

        option.value = service;
        option.textContent = service;

        if (service === selectedStaffService) {
            option.selected = true;
        }

        selector.appendChild(option);
    });

    selector.value = selectedStaffService;

    selector.addEventListener("change", function () {

        const newService = selector.value;

        if (newService === selectedStaffService) {
            return;
        }

        selectedStaffService = newService;

        // Clear the previous service's active token and countdown.
        activeToken = null;
        stopCountdown();

        displayActiveToken(null);

        // Load the newly selected service queue.
        loadStaffQueue();
    });

    element.appendChild(label);
    element.appendChild(selector);
}


// =========================================
// DISPLAY WAITING QUEUE
// =========================================

function displayWaitingQueue(queue) {

    const queueList = document.getElementById("queueList");

    if (!queueList) return;

    const waitingCount = document.getElementById("waitingCount");
    const emergencyCount = document.getElementById("emergencyCount");
    const nextToken = document.getElementById("nextToken");

    if (waitingCount) {
        waitingCount.textContent = queue.length;
    }

    if (emergencyCount) {
        emergencyCount.textContent =
            queue.filter(token => token.emergency).length;
    }

    if (nextToken) {
        nextToken.textContent =
            queue.length ? queue[0].token_number : "--";
    }

    queueList.innerHTML = "";

    if (queue.length === 0) {
        queueList.textContent = "No waiting tokens.";
        return;
    }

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


// =========================================
// DISPLAY ACTIVE TOKEN
// =========================================

function displayActiveToken(token) {

    const currentToken = document.getElementById("currentToken");
    const currentService = document.getElementById("currentService");
    const currentStatus = document.getElementById("currentStatus");

    const callButton = document.getElementById("callNextButton");
    const completeButton = document.getElementById("completeButton");

    if (!currentToken || !currentService || !currentStatus) {
        return;
    }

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

    const tokenChanged =
        !activeToken ||
        activeToken.token_number !== token.token_number;

    activeToken = token;

    currentToken.textContent = token.token_number;
    currentService.textContent = token.service;
    currentStatus.textContent = token.status;

    callButton.disabled = true;

    if (token.status === "SERVING") {

        completeButton.disabled = true;

        if (tokenChanged || countdownTimer === null) {

            stopCountdown();

            startCountdown(token.ready_seconds_remaining);
        }

    } else if (token.status === "READY") {

        stopCountdown();

        completeButton.disabled = false;

    } else {

        completeButton.disabled = true;
    }
}


// =========================================
// HOSPITAL EMERGENCY REQUESTS
// =========================================

async function loadEmergencyRequests() {

    if (isLoadingEmergency) return;

    isLoadingEmergency = true;

    const section = document.getElementById(
        "emergencyVerificationSection"
    );

    const container = document.getElementById(
        "emergencyRequestsContainer"
    );

    try {

        const response = await fetch(
            `${STAFF_API}/staff/emergency-requests`,
            {
                method: "GET",
                credentials: "same-origin",
                headers: {
                    "Accept": "application/json"
                }
            }
        );

        // Non-hospital staff should not see this panel.
        if (response.status === 401 || response.status === 403) {

            if (section) {
                section.hidden = true;
            }

            return;
        }

        const data = await readApiResponse(response);

        if (section) {
            section.hidden = false;
        }

        displayEmergencyRequests(data.requests || []);

    } catch (error) {

        console.error("Emergency verification error:", error);

        if (container) {
            container.textContent = error.message;
        }

    } finally {

        isLoadingEmergency = false;
    }
}


// =========================================
// DISPLAY EMERGENCY REQUESTS
// =========================================

function displayEmergencyRequests(requests) {

    const container = document.getElementById(
        "emergencyRequestsContainer"
    );

    if (!container) return;

    container.innerHTML = "";

    if (requests.length === 0) {

        container.textContent = "No pending emergency requests.";

        return;
    }

    requests.forEach(request => {

        const card = document.createElement("div");
        card.className = "emergency-request";

        const heading = document.createElement("h3");

        heading.textContent =
            `Token: ${request.token_number || "--"}`;

        const service = document.createElement("p");

        service.textContent =
            `Service: ${request.service || "--"}`;

        const institution = document.createElement("p");

        institution.textContent =
            `Institution: ${request.institution_name || "--"}`;

        const status = document.createElement("p");

        status.textContent = "Verification: PENDING";

        const certificateLink = document.createElement("a");

        certificateLink.textContent = "View Medical Certificate";
        certificateLink.className = "certificate-link";
        certificateLink.target = "_blank";
        certificateLink.rel = "noopener noreferrer";

        if (request.certificate_url) {

            certificateLink.href =
                request.certificate_url.startsWith("http")
                    ? request.certificate_url
                    : request.certificate_url.startsWith("/")
                        ? request.certificate_url
                        : `${STAFF_API}/${request.certificate_url}`;

        } else {

            certificateLink.textContent = "Certificate unavailable";

            certificateLink.removeAttribute("href");
        }

        const actions = document.createElement("div");
        actions.className = "emergency-actions";

        const approveButton = document.createElement("button");

        approveButton.className = "staff-button approve-button";
        approveButton.textContent = "Approve";

        approveButton.addEventListener("click", function () {

            updateEmergencyRequest(request.id, "approve");

        });

        const rejectButton = document.createElement("button");

        rejectButton.className = "staff-button reject-button";
        rejectButton.textContent = "Reject";

        rejectButton.addEventListener("click", function () {

            updateEmergencyRequest(request.id, "reject");

        });

        actions.appendChild(approveButton);
        actions.appendChild(rejectButton);

        card.appendChild(heading);
        card.appendChild(service);
        card.appendChild(institution);
        card.appendChild(status);
        card.appendChild(certificateLink);
        card.appendChild(actions);

        container.appendChild(card);
    });
}


// =========================================
// APPROVE OR REJECT EMERGENCY REQUEST
// =========================================

async function updateEmergencyRequest(tokenId, decision) {

    const confirmation = confirm(
        `Are you sure you want to ${decision} this emergency request?`
    );

    if (!confirmation) return;

    try {

        const response = await fetch(
            `${STAFF_API}/staff/emergency/${tokenId}/${decision}`,
            {
                method: "POST",
                credentials: "same-origin",
                headers: {
                    "Accept": "application/json"
                }
            }
        );

        const data = await readApiResponse(response);

        showMessage(
            data.message ||
            `Emergency request ${decision}d successfully.`
        );

        await loadEmergencyRequests();
        await loadStaffQueue();

    } catch (error) {

        console.error("Emergency update error:", error);

        showMessage(error.message);
    }
}


// =========================================
// CALL NEXT TOKEN
// =========================================

async function callNextToken() {

    const callButton = document.getElementById("callNextButton");
    const service = getSelectedService();

    if (!service) {
        showMessage("Please select a service first.");
        return;
    }

    callButton.disabled = true;

    try {

        const response = await fetch(
            `${STAFF_API}/serve-next?service=${encodeURIComponent(service)}`,
            {
                method: "POST",
                credentials: "same-origin",
                headers: {
                    "Accept": "application/json"
                }
            }
        );

        const data = await readApiResponse(response);

        if (!data.token) {
            throw new Error(data.message || "No token available.");
        }

        showMessage(
            "Now serving token " + data.token.token_number
        );

        await loadStaffQueue();

    } catch (error) {

        console.error("Call next error:", error);

        showMessage(error.message);

    } finally {

        await loadStaffQueue();
    }
}


// =========================================
// COMPLETE CURRENT TOKEN
// =========================================

async function completeCurrentToken() {

    if (!activeToken || activeToken.status !== "READY") {
        return;
    }

    const completeButton = document.getElementById("completeButton");
    const service = getSelectedService();

    if (!service) {
        showMessage("Please select a service first.");
        return;
    }

    completeButton.disabled = true;

    try {

        const response = await fetch(
            `${STAFF_API}/complete/${encodeURIComponent(activeToken.token_number)}?service=${encodeURIComponent(service)}`,
            {
                method: "POST",
                credentials: "same-origin",
                headers: {
                    "Accept": "application/json"
                }
            }
        );

        const data = await readApiResponse(response);

        stopCountdown();

        if (data.next_token) {

            showMessage(
                "Service completed. Now serving " +
                data.next_token.token_number
            );

        } else {

            showMessage("Service completed successfully.");
        }

        await loadStaffQueue();

    } catch (error) {

        console.error("Complete service error:", error);

        showMessage(error.message);

        await loadStaffQueue();
    }
}


// =========================================
// COUNTDOWN
// =========================================

function startCountdown(seconds) {

    remainingSeconds = Math.max(0, Number(seconds) || 0);

    updateCountdown();

    countdownTimer = setInterval(function () {

        remainingSeconds--;

        updateCountdown();

        if (remainingSeconds <= 0) {

            stopCountdown();

            showMessage(
                "Response time expired. Refreshing queue..."
            );

            loadStaffQueue();
        }

    }, 1000);
}


// =========================================
// UPDATE COUNTDOWN DISPLAY
// =========================================

function updateCountdown() {

    const countdown = document.getElementById("currentCountdown");

    if (!countdown) return;

    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = remainingSeconds % 60;

    countdown.textContent =
        String(minutes).padStart(2, "0") + ":" +
        String(seconds).padStart(2, "0");
}


// =========================================
// STOP COUNTDOWN
// =========================================

function stopCountdown() {

    if (countdownTimer !== null) {

        clearInterval(countdownTimer);
    }

    countdownTimer = null;
    remainingSeconds = 0;

    const countdown = document.getElementById("currentCountdown");

    if (countdown) {
        countdown.textContent = "--:--";
    }
}


// =========================================
// DISPLAY MESSAGE
// =========================================

function showMessage(message) {

    const element = document.getElementById("staffMessage");

    if (element) {

        element.textContent = message;
    }
}
