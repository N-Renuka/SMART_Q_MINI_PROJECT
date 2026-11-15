
const API_BASE_URL = "http://127.0.0.1:5000/api";

document.addEventListener("DOMContentLoaded", function () {

    // =========================
    // HTML ELEMENTS
    // =========================

    const industry = document.getElementById("industry");
    const category = document.getElementById("category");
    const specificService = document.getElementById("specificService");

    const categorySection = document.getElementById("categorySection");
    const serviceSection = document.getElementById("serviceSection");
    const detailsSection = document.getElementById("detailsSection");

    const outpassSection = document.getElementById("outpassSection");
    const addressSection = document.getElementById("addressSection");
    const emergencySection = document.getElementById("emergencySection");

    const bookingForm = document.getElementById("bookingForm");
    const bookingMessage = document.getElementById("bookingMessage");

    if (!bookingForm) return;

    // =========================
    // SERVICE DATA
    // =========================

    const serviceData = {

        Bank: {
            "Deposits": [
                "Cash Deposit",
                "Cheque Deposit",
                "Fixed Deposit"
            ],
            "Withdrawals": [
                "Cash Withdrawal",
                "Cheque Withdrawal"
            ],
            "Account Services": [
                "New Account Opening",
                "Account Details Update",
                "Account Closure"
            ],
            "Card Services": [
                "Debit Card",
                "Credit Card",
                "Card Replacement"
            ],
            "Loan Services": [
                "Personal Loan",
                "Education Loan",
                "Home Loan"
            ],
            "Other Services": [
                "Passbook Update",
                "Bank Statement",
                "KYC Update"
            ]
        },

        Hospital: {
            "Fever & Infection Blood Tests": [
                "Complete Blood Count (CBC)",
                "Typhoid Test - Widal",
                "Typhidot Test",
                "Dengue NS1 Antigen",
                "Dengue Antibodies",
                "Malaria Smear",
                "Malaria Rapid Antigen",
                "CRP Test",
                "ESR Test"
            ],

            "Stomach & Digestive Tests": [
                "Stool Routine",
                "Stool Culture",
                "Liver Function Test (LFT)",
                "Amylase Test",
                "Lipase Test"
            ],

            "Hydration & Kidney Checks": [
                "Serum Electrolytes",
                "Kidney Function Test (KFT)"
            ],

            "Other Hospital Services": [
                "Doctor Consultation",
                "General Health Checkup",
                "Follow-up Consultation"
            ]
        },

        Government: {
            "Identity Documents": [
                "Aadhaar Update",
                "PAN Card Services"
            ],
            "Certificates": [
                "Income Certificate",
                "Caste Certificate",
                "Residence Certificate",
                "Birth Certificate",
                "Death Certificate"
            ],
            "Revenue Services": [
                "Land Records",
                "Property Services"
            ],
            "Transport Services": [
                "Driving Licence",
                "Vehicle Registration"
            ],
            "Other Services": [
                "Application Submission",
                "Document Verification"
            ]
        },

        Outpass: {
            "Holiday Outpass": [
                "Weekend Holiday",
                "Semester Break",
                "Festival Holiday"
            ],
            "Personal Outpass": [
                "Personal Work",
                "Shopping",
                "Bank Work"
            ],
            "Medical Outpass": [
                "Hospital Visit",
                "Medical Emergency"
            ],
            "Family Outpass": [
                "Family Function",
                "Family Emergency"
            ],
            "Other Outpass": [
                "Other Approved Work"
            ]
        }
    };

    // =========================
    // DATE VALIDATION
    // =========================

    const visitDate = document.getElementById("visitDate");

    if (visitDate) {
        const today = new Date();

        const localToday = new Date(
            today.getTime() - today.getTimezoneOffset() * 60000
        ).toISOString().split("T")[0];

        visitDate.min = localToday;
    }

    // =========================
    // STEP 1: SELECT INDUSTRY
    // =========================

    if (industry) {

        industry.addEventListener("change", function () {

            category.innerHTML = '<option value="">Select category</option>';
            specificService.innerHTML = '<option value="">Select service</option>';

            serviceSection.hidden = true;
            detailsSection.hidden = true;

            const selectedIndustry = industry.value;

            if (!selectedIndustry) {
                categorySection.hidden = true;
                return;
            }

            const categories = serviceData[selectedIndustry];

            if (!categories) return;

            Object.keys(categories).forEach(function (name) {

                const option = document.createElement("option");

                option.value = name;
                option.textContent = name;

                category.appendChild(option);
            });

            categorySection.hidden = false;

            const isOutpass = selectedIndustry === "Outpass";

            outpassSection.hidden = !isOutpass;
            addressSection.hidden = isOutpass;
            emergencySection.hidden = isOutpass;

            document.getElementById("startingAddress").required = !isOutpass;

            document.getElementById("destination").required = isOutpass;
            document.getElementById("departureTime").required = isOutpass;
            document.getElementById("returnTime").required = isOutpass;
            document.getElementById("outpassReason").required = isOutpass;
        });
    }

    // =========================
    // STEP 2: SELECT CATEGORY
    // =========================

    if (category) {

        category.addEventListener("change", function () {

            specificService.innerHTML = '<option value="">Select service</option>';

            detailsSection.hidden = true;

            if (!category.value) {
                serviceSection.hidden = true;
                return;
            }

            const services =
                serviceData[industry.value][category.value];

            services.forEach(function (service) {

                const option = document.createElement("option");

                option.value = service;
                option.textContent = service;

                specificService.appendChild(option);
            });

            serviceSection.hidden = false;
        });
    }

    // =========================
    // STEP 3: SELECT SERVICE
    // =========================

    if (specificService) {

        specificService.addEventListener("change", function () {

            detailsSection.hidden = !specificService.value;
        });
    }

    // =========================
    // STEP 4: BOOK TOKEN THROUGH BACKEND
    // =========================

    bookingForm.addEventListener("submit", async function (event) {

        event.preventDefault();
        const submitButton = bookingForm.querySelector(
    'button[type="submit"]'
);

if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = "Booking...";
}

        const currentUser = JSON.parse(
            localStorage.getItem("smartqCurrentUser") || "null"
        );
        const userId = currentUser?.user_id || currentUser?.id;
        // Login verification
        if (!currentUser || !userId) {

            bookingMessage.textContent =
                "Please login before booking your token.";

            setTimeout(function () {
                window.location.href = "/login";
            }, 1000);

            return;
        }

        const selectedIndustry = industry.value;
        const selectedCategory = category.value;
        const service = specificService.value;

        const location =
            document.getElementById("location").value.trim();

        const visitDateValue = visitDate.value;

        const isOutpass = selectedIndustry === "Outpass";

        const startingAddress =
            document.getElementById("startingAddress").value.trim();

        const emergency =
            !isOutpass &&
            document.getElementById("emergency").checked;

        // Validate selection
        if (!selectedIndustry || !selectedCategory || !service) {

            bookingMessage.textContent =
                "Please select industry, category and service.";

            return;
        }

        if (!location || !visitDateValue) {

            bookingMessage.textContent =
                "Please enter location and visit date.";

            return;
        }

        if (!isOutpass && !startingAddress) {

            bookingMessage.textContent =
                "Please enter your starting address.";

            return;
        }

        // Validate outpass
        let outpassDetails = {};

        if (isOutpass) {

            const departure =
                document.getElementById("departureTime").value;

            const returnTime =
                document.getElementById("returnTime").value;

            if (
                !departure ||
                !returnTime ||
                returnTime <= departure
            ) {

                bookingMessage.textContent =
                    "Return date and time must be after departure.";

                return;
            }

            const destination =
                document.getElementById("destination").value.trim();

            const reason =
                document.getElementById("outpassReason").value.trim();

            if (!destination || !reason) {

                bookingMessage.textContent =
                    "Please complete all outpass details.";

                return;
            }

            outpassDetails = {
                destination: destination,
                departureTime: departure,
                returnTime: returnTime,
                reason: reason
            };
        }

        // Prepare backend request
        const bookingData = {

    user_id: userId,

    industry: selectedIndustry,
    category: selectedCategory,
    service: service,

    // Institution selected by the customer
    institution_name: location,

    location: location,
    visit_date: visitDateValue,
    starting_address: startingAddress,

    emergency: emergency,

    ...outpassDetails
};

        bookingMessage.textContent =
            "Connecting to SMART Q and booking your token...";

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

                bookingMessage.textContent =
                    data.error || "Token booking failed.";

                return;
            }

            // Use the REAL backend-generated token.
            const token = {

                number: data.token_number,

                service: data.service || service,

                industry: selectedIndustry,
                category: selectedCategory,
                institution_name: location,
                location: location,
                visitDate: visitDateValue,

                startingAddress: startingAddress,

                emergency: data.emergency ?? emergency,

                status: data.status,

                peopleAhead: 0,
                waitTime: 0
            };

            localStorage.setItem(
                "smartqToken",
                JSON.stringify(token)
            );

            bookingMessage.textContent =
                `Token ${data.token_number} booked successfully! Redirecting...`;

            setTimeout(function () {

                window.location.href = "/dashboard";

            }, 1000);

        } catch (error) {

            console.error("Booking error:", error);

            bookingMessage.textContent =
                "Cannot connect to SMART Q backend. Please check whether Flask is running.";
            if (submitButton) {
    submitButton.disabled = false;
    submitButton.textContent = "Book Token";
}
        }

    });

});
