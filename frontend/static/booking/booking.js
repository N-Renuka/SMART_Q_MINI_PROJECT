const API_BASE_URL = "http://127.0.0.1:5000/api";

const serviceData = {
    Bank: {
        "Deposits": ["Cash Deposit", "Cheque Deposit", "Fixed Deposit"],
        "Withdrawals": ["Cash Withdrawal", "Cheque Withdrawal"],
        "Account Services": ["New Account Opening", "Account Details Update", "Account Closure"],
        "Card Services": ["Debit Card", "Credit Card", "Card Replacement"],
        "Loan Services": ["Personal Loan", "Education Loan", "Home Loan"],
        "Other Services": ["Passbook Update", "Bank Statement", "KYC Update"]
    },

    Hospital: {
        "Fever & Infection Blood Tests": [
            "Complete Blood Count (CBC)", "Typhoid Test - Widal",
            "Typhidot Test", "Dengue NS1 Antigen",
            "Dengue Antibodies", "Malaria Smear",
            "Malaria Rapid Antigen", "CRP Test", "ESR Test"
        ],
        "Stomach & Digestive Tests": [
            "Stool Routine", "Stool Culture",
            "Liver Function Test (LFT)", "Amylase Test", "Lipase Test"
        ],
        "Hydration & Kidney Checks": [
            "Serum Electrolytes", "Kidney Function Test (KFT)"
        ],
        "Other Hospital Services": [
            "Doctor Consultation", "General Health Checkup",
            "Follow-up Consultation"
        ]
    },

    Government: {
        "Identity Documents": ["Aadhaar Update", "PAN Card Services"],
        "Certificates": [
            "Income Certificate", "Caste Certificate",
            "Residence Certificate", "Birth Certificate", "Death Certificate"
        ],
        "Revenue Services": ["Land Records", "Property Services"],
        "Transport Services": ["Driving Licence", "Vehicle Registration"],
        "Other Services": ["Application Submission", "Document Verification"]
    },

    Outpass: {
        "Holiday Outpass": ["Weekend Holiday", "Semester Break", "Festival Holiday"],
        "Personal Outpass": ["Personal Work", "Shopping", "Bank Work"],
        "Medical Outpass": ["Hospital Visit", "Medical Emergency"],
        "Family Outpass": ["Family Function", "Family Emergency"],
        "Other Outpass": ["Other Approved Work"]
    }
};

const industries = [
    {name:"Bank", icon:"🏦", description:"Banking, deposits, withdrawals and account services"},
    {name:"Hospital", icon:"🏥", description:"Medical consultations, tests and hospital services"},
    {name:"Government", icon:"🏛️", description:"Government documents, certificates and public services"},
    {name:"Outpass", icon:"��", description:"College and university outpass requests"}
];

const icons = {
    "Deposits":"💰", "Withdrawals":"💳", "Account Services":"👤",
    "Card Services":"💳", "Loan Services":"🏠", "Other Services":"📄",
    "Fever & Infection Blood Tests":"🩸", "Stomach & Digestive Tests":"🩺",
    "Hydration & Kidney Checks":"💧", "Other Hospital Services":"🏥",
    "Identity Documents":"🪪", "Certificates":"📜",
    "Revenue Services":"🏢", "Transport Services":"🚗",
    "Holiday Outpass":"🏖️", "Personal Outpass":"🧳",
    "Medical Outpass":"🚑", "Family Outpass":"👨‍👩‍👧",
    "Other Outpass":"📋"
};

function getState() {
    return JSON.parse(sessionStorage.getItem("smartqBooking") || "{}");
}

function saveState(data) {
    sessionStorage.setItem("smartqBooking", JSON.stringify(data));
}

function go(page) {
    window.location.href = page + ".html";
}

function header() {
    return `
        <header class="booking-header">
            <a class="logo" href="/dashboard">SMART <span>Q</span></a>
            <a class="header-link" href="/dashboard">Back to Dashboard</a>
        </header>`;
}

function progress(active) {
    const steps = ["Industry", "Category", "Service", "Details", "Confirmation"];
    return `
    <div class="progress">
        ${steps.map((name, i) => `
            <div class="progress-step ${i + 1 === active ? "active" : i + 1 < active ? "completed" : ""}">
                <span>${i + 1}</span>${name}
            </div>`).join("")}
    </div>`;
}

function layout(step, title, subtitle, content) {
    document.getElementById("bookingApp").innerHTML = `
        ${header()}
        <main class="booking-container">
            ${progress(step)}
            <div class="page-heading">
                <p class="eyebrow">SMART Q • ONLINE BOOKING</p>
                <h1>${title}</h1>
                <p>${subtitle}</p>
            </div>
            ${content}
        </main>`;
}

function showIndustry() {
    layout(1, "Choose Your Industry", "Select where you want to book your token.", `
        <div class="selection-grid">
            ${industries.map(item => `
                <button class="selection-card" data-industry="${item.name}">
                    <span class="card-icon">${item.icon}</span>
                    <h3>${item.name}</h3>
                    <p>${item.description}</p>
                </button>`).join("")}
        </div>
    `);

    document.querySelectorAll("[data-industry]").forEach(card => {
        card.addEventListener("click", () => {
            const state = getState();
            state.industry = card.dataset.industry;
            delete state.category;
            delete state.service;
            saveState(state);
            go("category");
        });
    });
}

function showCategory() {
    const state = getState();

    if (!state.industry || !serviceData[state.industry]) {
        go("industry");
        return;
    }

    const categories = Object.keys(serviceData[state.industry]);

    layout(2, `Choose a ${state.industry} Category`, "Select the category that matches your requirement.", `
        <div class="selection-grid">
            ${categories.map(name => `
                <button class="selection-card" data-category="${name}">
                    <span class="card-icon">${icons[name] || "📋"}</span>
                    <h3>${name}</h3>
                    <p>Explore available ${name.toLowerCase()} services.</p>
                </button>`).join("")}
        </div>
        <div class="navigation">
            <button class="btn btn-secondary" id="backBtn">← Back</button>
        </div>
    `);

    document.getElementById("backBtn").onclick = () => go("industry");

    document.querySelectorAll("[data-category]").forEach(card => {
        card.addEventListener("click", () => {
            state.category = card.dataset.category;
            delete state.service;
            saveState(state);
            go("service");
        });
    });
}

function showService() {
    const state = getState();

    if (!state.industry || !state.category ||
        !serviceData[state.industry]?.[state.category]) {
        go("industry");
        return;
    }

    const services = serviceData[state.industry][state.category];

    layout(3, "Choose Your Service", `Available services under ${state.category}.`, `
        <div class="selection-grid">
            ${services.map(service => `
                <button class="selection-card" data-service="${service}">
                    <span class="card-icon">📌</span>
                    <h3>${service}</h3>
                    <p>Select this service to continue your booking.</p>
                </button>`).join("")}
        </div>
        <div class="navigation">
            <button class="btn btn-secondary" id="backBtn">← Back</button>
        </div>
    `);

    document.getElementById("backBtn").onclick = () => go("category");

    document.querySelectorAll("[data-service]").forEach(card => {
        card.addEventListener("click", () => {
            state.service = card.dataset.service;
            saveState(state);
            go("details");
        });
    });
}

function showDetails() {
    const state = getState();

    if (!state.industry || !state.category || !state.service) {
        go("industry");
        return;
    }

    const isOutpass = state.industry === "Outpass";
    const isHospital = state.industry === "Hospital";

    layout(4, "Enter Your Details", "Please provide the information required to book your token.", `
        <form class="form-card" id="bookingForm">

            <div class="form-group">
                <label>Selected Industry</label>
                <input value="${state.industry}" readonly>
            </div>

            <div class="form-group">
                <label>Selected Category</label>
                <input value="${state.category}" readonly>
            </div>

            <div class="form-group">
                <label>Selected Service</label>
                <input value="${state.service}" readonly>
            </div>

            <div class="form-group">
                <label for="location">${isOutpass ? "College / University Name" : "Institution / Branch Name"}</label>
                <input id="location" name="location" required placeholder="Enter institution or branch name">
            </div>

            <div class="form-group">
                <label for="visitDate">Visit Date</label>
                <input type="date" id="visitDate" required>
            </div>

            ${isOutpass ? `
                <div class="form-group">
                    <label for="startingAddress">Starting Address</label>
                    <input id="startingAddress" placeholder="Enter your starting address">
                </div>

                <div class="form-group">
                    <label for="destination">Destination</label>
                    <input id="destination" required placeholder="Where are you going?">
                </div>

                <div class="form-group">
                    <label for="departureTime">Departure Date and Time</label>
                    <input type="datetime-local" id="departureTime" required>
                </div>

                <div class="form-group">
                    <label for="returnTime">Return Date and Time</label>
                    <input type="datetime-local" id="returnTime" required>
                </div>

                <div class="form-group">
                    <label for="reason">Reason for Outpass</label>
                    <textarea id="reason" required placeholder="Enter your reason"></textarea>
                </div>
            ` : `
                <div class="form-group">
                    <label for="startingAddress">Starting Address</label>
                    <input id="startingAddress" required placeholder="Enter your starting address">
                </div>
            `}

            ${isHospital ? `
                <div class="form-group">
                    <label>
                        <input type="checkbox" id="emergency">
                        Is this a medical emergency?
                    </label>
                </div>

                <div class="form-group" id="certificateGroup" hidden>
                    <label for="medicalCertificate">Upload Medical Certificate</label>
                    <input type="file" id="medicalCertificate" accept=".pdf,.jpg,.jpeg,.png">
                    <p class="form-note">Allowed: PDF, JPG, JPEG, PNG. Maximum size: 5 MB.</p>
                </div>
            ` : ""}

            <div class="message" id="bookingMessage" role="alert"></div>

            <div class="navigation">
                <button type="button" class="btn btn-secondary" id="backBtn">← Back</button>
                <button type="submit" class="btn btn-primary" id="submitBtn">Generate My Token →</button>
            </div>
        </form>
    `);

    const dateInput = document.getElementById("visitDate");
    const today = new Date();
    dateInput.min = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
        .toISOString().split("T")[0];

    document.getElementById("backBtn").onclick = () => go("service");

    if (isHospital) {
        const emergency = document.getElementById("emergency");
        const certificateGroup = document.getElementById("certificateGroup");
        const certificate = document.getElementById("medicalCertificate");

        emergency.addEventListener("change", () => {
            certificateGroup.hidden = !emergency.checked;
            certificate.required = emergency.checked;
            if (!emergency.checked) certificate.value = "";
        });
    }

    document.getElementById("bookingForm").addEventListener("submit", submitBooking);
}

async function submitBooking(event) {
    event.preventDefault();

    const state = getState();
    const message = document.getElementById("bookingMessage");
    const button = document.getElementById("submitBtn");

    let currentUser;
    try {
        currentUser = JSON.parse(sessionStorage.getItem("smartqCurrentUser") || "null");
    } catch {
        currentUser = null;
    }

    const userId = currentUser?.user_id || currentUser?.id;
    const authToken = sessionStorage.getItem("smartqAuthToken");

    if (!currentUser || !userId || !authToken) {
        message.textContent = "Please login before booking your token.";
        setTimeout(() => window.location.href = "/login", 1000);
        return;
    }

    const location = document.getElementById("location").value.trim();
    const visitDate = document.getElementById("visitDate").value;
    const startingAddress = document.getElementById("startingAddress").value.trim();

    const isOutpass = state.industry === "Outpass";
    const isHospital = state.industry === "Hospital";
    const emergency = isHospital && document.getElementById("emergency").checked;

    if (!location || !visitDate || (!isOutpass && !startingAddress)) {
        message.textContent = "Please complete all required details.";
        return;
    }

    let outpassDetails = {};

    if (isOutpass) {
        const departure = document.getElementById("departureTime").value;
        const returnTime = document.getElementById("returnTime").value;
        const destination = document.getElementById("destination").value.trim();
        const reason = document.getElementById("reason").value.trim();

        if (!departure || !returnTime || returnTime <= departure ||
            !destination || !reason) {
            message.textContent = "Please enter valid outpass details. Return must be after departure.";
            return;
        }

        outpassDetails = {
            destination,
            departureTime: departure,
            returnTime,
            reason
        };
    }

    let certificateInput = null;

    if (emergency) {
        certificateInput = document.getElementById("medicalCertificate");

        if (!certificateInput.files.length) {
            message.textContent = "Please upload your medical certificate.";
            return;
        }

        const file = certificateInput.files[0];
        const extension = file.name.split(".").pop().toLowerCase();

        if (!["pdf", "jpg", "jpeg", "png"].includes(extension)) {
            message.textContent = "Only PDF, JPG, JPEG and PNG files are allowed.";
            return;
        }

        if (file.size === 0 || file.size > 5 * 1024 * 1024) {
            message.textContent = "The certificate must be non-empty and not exceed 5 MB.";
            return;
        }
    }

    const bookingData = {
        user_id: userId,
        industry: state.industry,
        category: state.category,
        service: state.service,
        institution_name: location,
        location: location,
        visit_date: visitDate,
        starting_address: startingAddress,
        emergency: emergency,
        ...outpassDetails
    };

    const formData = new FormData();

    Object.entries(bookingData).forEach(([key, value]) => {
        formData.append(key, value ?? "");
    });

    if (emergency) {
        formData.append("medical_certificate", certificateInput.files[0]);
    }

    button.disabled = true;
    button.textContent = "Booking...";
    message.textContent = "Connecting to SMART Q and booking your token...";

    try {
        const response = await fetch(`${API_BASE_URL}/book-token`, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${authToken}`
            },
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            message.textContent = data.error || "Token booking failed.";
            button.disabled = false;
            button.textContent = "Generate My Token →";
            return;
        }

        const token = {
            number: data.token_number,
            service: data.service || state.service,
            industry: state.industry,
            category: state.category,
            institution_name: location,
            location: location,
            visitDate: visitDate,
            startingAddress: startingAddress,
            emergency: data.emergency,
            emergency_requested: data.emergency_requested,
            verification_status: data.verification_status,
            status: data.status,
            peopleAhead: 0,
            waitTime: 0
        };

        sessionStorage.setItem("smartqToken", JSON.stringify(token));
        sessionStorage.setItem("smartqBookingMessage",
            data.verification_status === "PENDING"
                ? "Your medical certificate is awaiting hospital verification."
                : "Your token has been booked successfully!");

        go("confirmation");

    } catch (error) {
        console.error("Booking error:", error);
        message.textContent = "Cannot connect to SMART Q backend. Please check whether Flask is running.";
        button.disabled = false;
        button.textContent = "Generate My Token →";
    }
}

function showConfirmation() {
    let token;

    try {
        token = JSON.parse(sessionStorage.getItem("smartqToken") || "null");
    } catch {
        token = null;
    }

    if (!token) {
        layout(5, "No Booking Found", "Please complete your booking first.", `
            <div class="confirmation-card">
                <p>No token information is available.</p>
                <br>
                <a class="btn btn-primary" href="industry.html">Start Booking</a>
            </div>
        `);
        return;
    }

    const bookingMessage = sessionStorage.getItem("smartqBookingMessage") || "Your token has been booked.";

    layout(5, "Booking Confirmed!", "Your SMART Q token has been generated.", `
        <div class="confirmation-card">
            <div class="success-icon">✅</div>
            <h2>Your Token Number</h2>
            <div class="token-number">${token.number || "Generated"}</div>
            <p>${bookingMessage}</p>

            <div class="confirmation-details">
                <p><strong>Industry:</strong> ${token.industry || "-"}</p>
                <p><strong>Category:</strong> ${token.category || "-"}</p>
                <p><strong>Service:</strong> ${token.service || "-"}</p>
                <p><strong>Institution:</strong> ${token.institution_name || "-"}</p>
                <p><strong>Visit Date:</strong> ${token.visitDate || "-"}</p>
                <p><strong>Status:</strong> ${token.status || "-"}</p>
                ${token.verification_status ? `<p><strong>Verification:</strong> ${token.verification_status}</p>` : ""}
            </div>

            <a href="/dashboard" class="btn btn-primary">Go to Dashboard</a>
        </div>
    `);
}

document.addEventListener("DOMContentLoaded", () => {
    const page = document.body.dataset.page;

    if (page === "industry") showIndustry();
    if (page === "category") showCategory();
    if (page === "service") showService();
    if (page === "details") showDetails();
    if (page === "confirmation") showConfirmation();
});
