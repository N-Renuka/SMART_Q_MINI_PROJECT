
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

    const emergencyCheckbox = document.getElementById("emergency");
    const certificateSection = document.getElementById("medicalCertificateSection");
    const certificateInput = document.getElementById("medicalCertificate");

    const bookingForm = document.getElementById("bookingForm");
    const bookingMessage = document.getElementById("bookingMessage");

    const visitDate = document.getElementById("visitDate");

    const locationInput = document.getElementById("location");
    const startingAddressInput = document.getElementById("startingAddress");

    const destinationInput = document.getElementById("destination");
    const departureInput = document.getElementById("departureTime");
    const returnInput = document.getElementById("returnTime");
    const reasonInput = document.getElementById("outpassReason");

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
    // HELPER FUNCTIONS
    // =========================

    function showMessage(message) {

        if (bookingMessage) {
            bookingMessage.textContent = message;
        } else {
            alert(message);
        }
    }


    function resetSubmitButton() {

        const submitButton = bookingForm.querySelector(
            'button[type="submit"]'
        );

        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = "Book Token";
        }
    }


    // =========================
    // DATE VALIDATION
    // =========================

    if (visitDate) {

        const today = new Date();

        const localToday = new Date(
            today.getTime() - today.getTimezoneOffset() * 60000
        ).toISOString().split("T")[0];

        visitDate.min = localToday;
    }


    // =========================
    // EMERGENCY CERTIFICATE
    // =========================

    function updateEmergencyVisibility() {

        const isHospital = industry && industry.value === "Hospital";

        const isEmergency =
            isHospital &&
            emergencyCheckbox &&
            emergencyCheckbox.checked;

        if (emergencySection) {
            emergencySection.hidden = !isHospital;
        }

        if (certificateSection) {
            certificateSection.hidden = !isEmergency;
        }

        if (certificateInput) {

            certificateInput.required = Boolean(isEmergency);

            if (!isEmergency) {
                certificateInput.value = "";
            }
        }

        if (!isHospital && emergencyCheckbox) {
            emergencyCheckbox.checked = false;
        }
    }


    if (emergencyCheckbox) {

        emergencyCheckbox.addEventListener("change", function () {
            updateEmergencyVisibility();
        });
    }


    // =========================
    // STEP 1: SELECT INDUSTRY
    // =========================

    if (industry) {

        industry.addEventListener("change", function () {

            if (category) {
                category.innerHTML =
                    '<option value="">Select category</option>';
            }

            if (specificService) {
                specificService.innerHTML =
                    '<option value="">Select service</option>';
            }

            if (categorySection) categorySection.hidden = true;
            if (serviceSection) serviceSection.hidden = true;
            if (detailsSection) detailsSection.hidden = true;

            const selectedIndustry = industry.value;

            if (!selectedIndustry) {

                if (outpassSection) outpassSection.hidden = true;
                if (addressSection) addressSection.hidden = false;

                updateEmergencyVisibility();
                return;
            }

            const categories = serviceData[selectedIndustry];

            if (!categories) return;

            Object.keys(categories).forEach(function (name) {

                const option = document.createElement("option");

                option.value = name;
                option.textContent = name;

                if (category) {
                    category.appendChild(option);
                }
            });

            if (categorySection) {
                categorySection.hidden = false;
            }

            const isOutpass = selectedIndustry === "Outpass";

            if (outpassSection) {
                outpassSection.hidden = !isOutpass;
            }

            if (addressSection) {
                addressSection.hidden = isOutpass;
            }

            if (startingAddressInput) {
                startingAddressInput.required = !isOutpass;
            }

            if (destinationInput) {
                destinationInput.required = isOutpass;
            }

            if (departureInput) {
                departureInput.required = isOutpass;
            }

            if (returnInput) {
                returnInput.required = isOutpass;
            }

            if (reasonInput) {
                reasonInput.required = isOutpass;
            }

            updateEmergencyVisibility();
        });
    }


    // =========================
    // STEP 2: SELECT CATEGORY
    // =========================

    if (category) {

        category.addEventListener("change", function () {

            if (specificService) {
                specificService.innerHTML =
                    '<option value="">Select service</option>';
            }

            if (detailsSection) {
                detailsSection.hidden = true;
            }

            if (!category.value) {

                if (serviceSection) {
                    serviceSection.hidden = true;
                }

                return;
            }

            const services =
                serviceData[industry.value]?.[category.value];

            if (!services) return;

            services.forEach(function (service) {

                const option = document.createElement("option");

                option.value = service;
                option.textContent = service;

                if (specificService) {
                    specificService.appendChild(option);
                }
            });

            if (serviceSection) {
                serviceSection.hidden = false;
            }
        });
    }


    // =========================
    // STEP 3: SELECT SERVICE
    // =========================

    if (specificService) {

        specificService.addEventListener("change", function () {

            if (detailsSection) {
                detailsSection.hidden = !specificService.value;
            }
        });
    }


    // =========================
    // STEP 4: SUBMIT BOOKING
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

        showMessage("");


        // =========================
        // LOGIN VERIFICATION
        // =========================

        let currentUser;

        try {

            currentUser = JSON.parse(
                sessionStorage.getItem("smartqCurrentUser") || "null"
            );

        } catch (error) {

            currentUser = null;
        }

        const userId = currentUser?.user_id || currentUser?.id;

        const authToken = sessionStorage.getItem("smartqAuthToken");

        if (!currentUser || !userId || !authToken) {

            showMessage("Please login before booking your token.");

            resetSubmitButton();

            setTimeout(function () {
                window.location.href = "/login";
            }, 1000);

            return;
        }


        // =========================
        // GET FORM VALUES
        // =========================

        const selectedIndustry = industry?.value || "";
        const selectedCategory = category?.value || "";
        const service = specificService?.value || "";

        const location =
            locationInput?.value.trim() || "";

        const visitDateValue =
            visitDate?.value || "";

        const isOutpass = selectedIndustry === "Outpass";
        const isHospital = selectedIndustry === "Hospital";

        const startingAddress =
            startingAddressInput?.value.trim() || "";

        const emergency =
            isHospital &&
            emergencyCheckbox &&
            emergencyCheckbox.checked;


         // =========================
        // BANK BOOKING RESTRICTION
       // =========================
function checkBankAvailability() {

    if (industry.value !== "Bank") {
        return true;
    }

    const now = new Date();

    // Bank booking closes after 4:00 PM
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    if (currentMinutes >= 16 * 60) {
        showMessage(
            "Bank token booking is closed. Booking is available only until 4:00 PM."
        );
        return false;
    }

    // Add bank holidays in YYYY-MM-DD format.
    const bankHolidays = [
        // Example: "2026-12-25"
    ];

    const today = new Date();
    const localToday = new Date(
        today.getTime() - today.getTimezoneOffset() * 60000
    ).toISOString().split("T")[0];

    if (bankHolidays.includes(localToday)) {
        showMessage(
            "Bank token booking is unavailable today due to a bank holiday."
        );
        return false;
    }

    return true;
}   

        // =========================
        // VALIDATE SELECTION
        // =========================

        if (!selectedIndustry || !selectedCategory || !service) {

            showMessage(
                "Please select industry, category and service."
            );

            resetSubmitButton();
            return;
        }

        if (!location || !visitDateValue) {

            showMessage(
                "Please enter location and visit date."
            );

            resetSubmitButton();
            return;
        }

        if (!isOutpass && !startingAddress) {

            showMessage(
                "Please enter your starting address."
            );

            resetSubmitButton();
            return;
        }


        // =========================
        // VALIDATE EMERGENCY CERTIFICATE
        // =========================

        if (emergency) {

            if (!certificateInput || !certificateInput.files.length) {

                showMessage(
                    "Please upload your medical certificate for emergency verification."
                );

                resetSubmitButton();
                return;
            }

            const certificate = certificateInput.files[0];

            const allowedExtensions = [
                "pdf",
                "jpg",
                "jpeg",
                "png"
            ];

            const extension = certificate.name
                .split(".")
                .pop()
                .toLowerCase();

            if (!allowedExtensions.includes(extension)) {

                showMessage(
                    "Only PDF, JPG, JPEG and PNG certificates are allowed."
                );

                resetSubmitButton();
                return;
            }

            if (certificate.size > 5 * 1024 * 1024) {

                showMessage(
                    "Medical certificate must not exceed 5 MB."
                );

                resetSubmitButton();
                return;
            }

            if (certificate.size === 0) {

                showMessage(
                    "The selected certificate is empty."
                );

                resetSubmitButton();
                return;
            }
        }


        // =========================
        // VALIDATE OUTPASS
        // =========================

        let outpassDetails = {};

        if (isOutpass) {

            const departure = departureInput?.value || "";
            const returnTime = returnInput?.value || "";

            if (!departure || !returnTime) {

                showMessage(
                    "Please enter departure and return date/time."
                );

                resetSubmitButton();
                return;
            }

            if (returnTime <= departure) {

                showMessage(
                    "Return date and time must be after departure."
                );

                resetSubmitButton();
                return;
            }

            const destination =
                destinationInput?.value.trim() || "";

            const reason =
                reasonInput?.value.trim() || "";

            if (!destination || !reason) {

                showMessage(
                    "Please complete all outpass details."
                );

                resetSubmitButton();
                return;
            }

            outpassDetails = {
                destination: destination,
                departureTime: departure,
                returnTime: returnTime,
                reason: reason
            };
        }


        // =========================
        // PREPARE BOOKING DATA
        // =========================

        const bookingData = {

            user_id: userId,

            industry: selectedIndustry,
            category: selectedCategory,
            service: service,

            institution_name: location,
            location: location,

            visit_date: visitDateValue,

            starting_address: startingAddress,

            emergency: emergency,

            ...outpassDetails
        };


        // =========================
        // CREATE FORMDATA
        // =========================

        const formData = new FormData();

        Object.entries(bookingData).forEach(function ([key, value]) {

            formData.append(
                key,
                value === null || value === undefined ? "" : value
            );
        });

        if (emergency) {

            formData.append(
                "medical_certificate",
                certificateInput.files[0]
            );
        }


        // =========================
        // SEND TO FLASK BACKEND
        // =========================

        showMessage(
            "Connecting to SMART Q and booking your token..."
        );

        try {

            const response = await fetch(
                `${API_BASE_URL}/book-token`,
                {
                    method: "POST",

                    headers: {
                        "Authorization": `Bearer ${authToken}`
                    },

                    // Browser automatically sets multipart Content-Type.

                    body: formData
                }
            );

            const data = await response.json();

            if (!response.ok) {

                showMessage(
                    data.error ||
                    data.message ||
                    "Token booking failed."
                );

                resetSubmitButton();
                return;
            }


            // =========================
            // SAVE BACKEND TOKEN
            // =========================

            const token = {

                number: data.token_number,

                service: data.service || service,

                industry: selectedIndustry,
                category: selectedCategory,

                institution_name: location,
                location: location,

                visitDate: visitDateValue,

                startingAddress: startingAddress,

                emergency: data.emergency,
                emergency_requested: data.emergency_requested,

                verification_status: data.verification_status,

                status: data.status,

                peopleAhead: 0,
                waitTime: 0
            };

            sessionStorage.setItem(
                "smartqToken",
                JSON.stringify(token)
            );


            // =========================
            // SUCCESS MESSAGE
            // =========================

            if (data.verification_status === "PENDING") {

                showMessage(
                    `Token ${data.token_number} booked. Your medical certificate is awaiting hospital verification.`
                );

            } else {

                showMessage(
                    `Token ${data.token_number} booked successfully!`
                );
            }


            // =========================
            // REDIRECT TO DASHBOARD
            // =========================

            setTimeout(function () {

                window.location.href = "/dashboard";

            }, 1500);


        } catch (error) {

            console.error("Booking error:", error);

            showMessage(
                "Cannot connect to SMART Q backend. Please check whether Flask is running."
            );

            resetSubmitButton();
        }

    });


    // =========================
    // INITIALIZE PAGE
    // =========================

    updateEmergencyVisibility();

});
