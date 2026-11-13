
const API_BASE = "http://127.0.0.1:5000";

const serviceData = {
    Bank: {
        "Deposits": {
            "Cash Deposit": 5,
            "Cheque Deposit": 10,
            "Fixed Deposit": 15
        },
        "Withdrawals": {
            "Cash Withdrawal": 5,
            "Cheque Withdrawal": 10
        },
        "Account Services": {
            "New Account Opening": 20,
            "Account Details Update": 10,
            "Account Closure": 15
        },
        "Card Services": {
            "Debit Card": 10,
            "Credit Card": 10,
            "Card Replacement": 10
        },
        "Loan Services": {
            "Personal Loan": 20,
            "Education Loan": 20,
            "Home Loan": 30
        },
        "Other Services": {
            "Passbook Update": 5,
            "Bank Statement": 5,
            "KYC Update": 10
        }
    },

    Hospital: {
        "Fever and Infection Tests": {
            "CBC": 5,
            "Typhoid Widal / Typhidot": 10,
            "Dengue NS1": 10,
            "Malaria Test": 10,
            "CRP": 5,
            "ESR": 5
        },
        "Stomach and Digestive Tests": {
            "Stool Routine": 10,
            "Stool Culture": 10,
            "LFT": 10,
            "Amylase": 10,
            "Lipase": 10
        },
        "Kidney and Hydration Tests": {
            "Serum Electrolytes": 10,
            "KFT": 10
        },
        "Other Services": {
            "Doctor Consultation": 15,
            "General Health Checkup": 20,
            "Follow-up": 10
        }
    },

    Government: {
        "Identity Services": {
            "Aadhaar Update": 15,
            "PAN Services": 10
        },
        "Certificates": {
            "Income Certificate": 10,
            "Caste Certificate": 10,
            "Residence Certificate": 10,
            "Birth Certificate": 10,
            "Death Certificate": 10
        },
        "Revenue Services": {
            "Land Records": 15,
            "Property Services": 20
        },
        "Transport Services": {
            "Driving Licence": 20,
            "Vehicle Registration": 20
        },
        "Other Services": {
            "Application Submission": 10,
            "Document Verification": 10
        }
    },

    Outpass: {
        "Holiday Outpass": {
            "Weekend Outpass": 5,
            "Semester Break Outpass": 5,
            "Festival Outpass": 5
        },
        "Personal Outpass": {
            "Personal Work Outpass": 5,
            "Shopping Outpass": 5,
            "Bank Work Outpass": 5
        },
        "Medical Outpass": {
            "Hospital Visit Outpass": 5,
            "Medical Emergency Outpass": 5
        },
        "Family Outpass": {
            "Family Function Outpass": 5,
            "Family Emergency Outpass": 5
        }
    }
};

const industry = document.getElementById("industry");
const category = document.getElementById("category");
const service = document.getElementById("service");
const categorySection = document.getElementById("categorySection");
const serviceSection = document.getElementById("serviceSection");
const centerSection = document.getElementById("centerSection");
const dateSection = document.getElementById("dateSection");
const addressSection = document.getElementById("addressSection");
const emergencySection = document.getElementById("emergencySection");
const outpassSection = document.getElementById("outpassSection");
const serviceDuration = document.getElementById("serviceDuration");
const bookingMessage = document.getElementById("bookingMessage");
const bookButton = document.getElementById("bookButton");

const today = new Date();
const localToday = new Date(
    today.getTime() - today.getTimezoneOffset() * 60000
).toISOString().split("T")[0];

document.getElementById("preferredDate").min = localToday;

function resetSelect(selectElement, placeholder) {
    selectElement.innerHTML = "";

    const option = document.createElement("option");
    option.value = "";
    option.textContent = placeholder;

    selectElement.appendChild(option);
}

industry.addEventListener("change", function () {
    resetSelect(category, "Choose Category");
    resetSelect(service, "Choose Service");

    categorySection.hidden = !industry.value;
    serviceSection.hidden = true;
    centerSection.hidden = true;
    dateSection.hidden = true;
    addressSection.hidden = true;
    emergencySection.hidden = true;
    outpassSection.hidden = true;

    serviceDuration.textContent = "";

    if (!industry.value) return;

    Object.keys(serviceData[industry.value]).forEach(categoryName => {
        const option = document.createElement("option");
        option.value = categoryName;
        option.textContent = categoryName;
        category.appendChild(option);
    });

    if (industry.value === "Outpass") {
        outpassSection.hidden = false;
        document.getElementById("destination").required = true;
        document.getElementById("departureDate").required = true;
        document.getElementById("returnDate").required = true;
        document.getElementById("reason").required = true;
    } else {
        addressSection.hidden = false;
        emergencySection.hidden = false;

        document.getElementById("destination").required = false;
        document.getElementById("departureDate").required = false;
        document.getElementById("returnDate").required = false;
        document.getElementById("reason").required = false;
    }
});

category.addEventListener("change", function () {
    resetSelect(service, "Choose Service");

    serviceSection.hidden = !category.value;
    centerSection.hidden = true;
    dateSection.hidden = true;
    serviceDuration.textContent = "";

    if (!category.value) return;

    const services = serviceData[industry.value][category.value];

    Object.keys(services).forEach(serviceName => {
        const option = document.createElement("option");
        option.value = serviceName;
        option.textContent = serviceName;
        service.appendChild(option);
    });
});

service.addEventListener("change", function () {
    const duration = serviceData[industry.value][category.value][service.value];

    if (!service.value) {
        serviceDuration.textContent = "";
        centerSection.hidden = true;
        dateSection.hidden = true;
        return;
    }

    serviceDuration.textContent =
        `Estimated service duration: ${duration} minutes`;

    centerSection.hidden = false;
    dateSection.hidden = false;
});

document.getElementById("bookingForm").addEventListener("submit", async function (event) {
    event.preventDefault();

    if (!industry.value || !category.value || !service.value) {
        bookingMessage.textContent =
            "Please select your industry, category and service.";
        return;
    }

    const duration =
        serviceData[industry.value][category.value][service.value];

    const isOutpass = industry.value === "Outpass";

    const booking = {
        industry: industry.value,
        category: category.value,
        service: service.value,
        service_duration_minutes: duration,
        center: document.getElementById("center").value.trim(),
        preferred_date: document.getElementById("preferredDate").value,
        starting_address: isOutpass
            ? ""
            : document.getElementById("startingAddress").value.trim(),
        emergency: isOutpass
            ? false
            : document.getElementById("emergency").checked,
        destination: isOutpass
            ? document.getElementById("destination").value.trim()
            : "",
        departure_datetime: isOutpass
            ? document.getElementById("departureDate").value
            : "",
        return_datetime: isOutpass
            ? document.getElementById("returnDate").value
            : "",
        reason: isOutpass
            ? document.getElementById("reason").value.trim()
            : ""
    };

    if (isOutpass) {
        const departure = new Date(booking.departure_datetime);
        const returning = new Date(booking.return_datetime);

        if (
            !booking.departure_datetime ||
            !booking.return_datetime ||
            returning <= departure
        ) {
            bookingMessage.textContent =
                "Return date and time must be after departure.";
            return;
        }
    }

    bookButton.disabled = true;
    bookButton.textContent = "Booking...";

    try {
        const response = await fetch(`${API_BASE}/api/tokens`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(booking)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Token booking failed.");
        }

        if (!data.token_id) {
            throw new Error("The server did not return a token ID.");
        }

        const savedBooking = {
            ...booking,
            token_id: data.token_id,
            token_number: data.token_number,
            status: data.status || "WAITING"
        };

        localStorage.setItem(
            "smartQBooking",
            JSON.stringify(savedBooking)
        );

        window.location.href = "dashboard.html";

    } catch (error) {
        console.error("Booking error:", error);

        bookingMessage.textContent =
            error.message === "Failed to fetch"
                ? "Cannot connect to SMART Q server. Please check whether the backend is running."
                : error.message;

    } finally {
        bookButton.disabled = false;
        bookButton.textContent = "Book My Token";
    }
});