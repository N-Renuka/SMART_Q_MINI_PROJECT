
document.addEventListener("DOMContentLoaded", function () {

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

    // Set today's date as the minimum visit date.
    const visitDate = document.getElementById("visitDate");

    const today = new Date();
    const localToday = new Date(
        today.getTime() - today.getTimezoneOffset() * 60000
    ).toISOString().split("T")[0];

    visitDate.min = localToday;

    // STEP 1: Select industry.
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

        Object.keys(categories).forEach(function (name) {
            const option = document.createElement("option");
            option.value = name;
            option.textContent = name;
            category.appendChild(option);
        });

        categorySection.hidden = false;

        // Show outpass-specific fields only for outpass.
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

    // STEP 2: Select category.
    category.addEventListener("change", function () {

        specificService.innerHTML = '<option value="">Select service</option>';
        detailsSection.hidden = true;

        if (!category.value) {
            serviceSection.hidden = true;
            return;
        }

        const selectedIndustry = industry.value;
        const selectedCategory = category.value;

        const services = serviceData[selectedIndustry][selectedCategory];

        services.forEach(function (service) {
            const option = document.createElement("option");
            option.value = service;
            option.textContent = service;
            specificService.appendChild(option);
        });

        serviceSection.hidden = false;
    });

    // STEP 3: Select specific service.
    specificService.addEventListener("change", function () {

        detailsSection.hidden = !specificService.value;
    });

    // STEP 4: Submit booking.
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

        const isOutpass = industry.value === "Outpass";

        const booking = {
            industry: industry.value,
            category: category.value,
            service: specificService.value,
            location: document.getElementById("location").value.trim(),
            visitDate: visitDate.value,
            emergency: document.getElementById("emergency").checked,
            userEmail: currentUser.email,
            createdAt: new Date().toISOString()
        };

        if (isOutpass) {
            const departure = new Date(
                document.getElementById("departureTime").value
            );

            const returnDate = new Date(
                document.getElementById("returnTime").value
            );

            if (returnDate <= departure) {
                document.getElementById("bookingMessage").textContent =
                    "Return date and time must be after departure.";
                return;
            }

            booking.destination =
                document.getElementById("destination").value.trim();

            booking.departureTime =
                document.getElementById("departureTime").value;

            booking.returnTime =
                document.getElementById("returnTime").value;

            booking.reason =
                document.getElementById("outpassReason").value.trim();

        } else {
            booking.startingAddress =
                document.getElementById("startingAddress").value.trim();
        }

        // Temporary frontend demonstration only.
        // Actual token generation must be performed by Renuka's backend.
        booking.number = "SQ" + Math.floor(
            1000 + Math.random() * 9000
        );

        booking.status = isOutpass
            ? "Outpass Request Submitted"
            : "Booked";

        booking.peopleAhead = 4;
        booking.waitTime = 20;

        localStorage.setItem("smartqToken", JSON.stringify(booking));

        document.getElementById("bookingMessage").textContent =
            "Your demo booking has been created! Redirecting...";

        setTimeout(function () {
            window.location.href = "dashboard.html";
        }, 1200);
    });

});
