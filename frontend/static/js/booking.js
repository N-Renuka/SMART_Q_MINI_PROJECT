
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
    // EMERGENCY CERTIFICATE
    // =========================

    function updateEmergencyVisibility() {

        const isHospital = industry.value === "Hospital";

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

            category.innerHTML = '<option value="">Select category</option>';
            specificService.innerHTML = '<option value="">Select service</option>';

            serviceSection.hidden = true;
            detailsSection.hidden = true;

            const selectedIndustry = industry.value;

            if (!selectedIndustry) {

                categorySection.hidden = true;
                updateEmergencyVisibility();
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

            document.getElementById("startingAddress").required = !isOutpass;

            document.getElementById("destination").required = isOutpass;
            document.getElementById("departureTime").required = isOutpass;
            document.getElementById("returnTime").required = isOutpass;
            document.getElementById("outpassReason").required = isOutpass;

            updateEmergencyVisibility();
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
    // STEP 4: SUBMIT BOOKING
    // =========================

    bookingForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const submitButton = bookingForm.querySelector(
            'button[type="submit"]'
        );

        function resetSubmitButton() {

            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "Book Token";
            }
        }

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "Booking...";
        }

        bookingMessage.textContent = "";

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

        if (!currentUser || !userId) {

            bookingMessage.textContent =
                "Please login before booking your token.";

            resetSubmitButton();

            setTimeout(function () {
                window.location.href = "/login";
            }, 1000);

            return;
        }


        // =========================
        // GET FORM VALUES
        // =========================

        const selectedIndustry = industry.value;
        const selectedCategory = category.value;
        const service = specificService.value;

        const location =
            document.getElementById("location").value.trim();

        const visitDateValue = visitDate.value;

        const isOutpass = selectedIndustry === "Outpass";
        const isHospital = selectedIndustry === "Hospital";

        const startingAddress =
            document.getElementById("startingAddress").value.trim();

        const emergency =
            isHospital &&
            emergencyCheckbox &&
            emergencyCheckbox.checked;


        // =========================
        // VALIDATE SELECTION
        // =========================

        if (!selectedIndustry || !selectedCategory || !service) {

            bookingMessage.textContent =
                "Please select industry, category and service.";

            resetSubmitButton();
            return;
        }

        if (!location || !visitDateValue) {

            bookingMessage.textContent =
                "Please enter location and visit date.";

            resetSubmitButton();
            return;
        }

        if (!isOutpass && !startingAddress) {

            bookingMessage.textContent =
                "Please enter your starting address.";

            resetSubmitButton();
            return;
        }


        // =========================
        // VALIDATE EMERGENCY CERTIFICATE
        // =========================

        if (emergency) {

            if (!certificateInput || !certificateInput.files.length) {

                bookingMessage.textContent =
                    "Please upload your medical certificate for emergency verification.";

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

                bookingMessage.textContent =
                    "Only PDF, JPG, JPEG and PNG certificates are allowed.";

                resetSubmitButton();
                return;
            }

            if (certificate.size > 5 * 1024 * 1024) {

                bookingMessage.textContent =
                    "Medical certificate must not exceed 5 MB.";

                resetSubmitButton();
                return;
            }

            if (certificate.size === 0) {

                bookingMessage.textContent =
                    "The selected certificate is empty.";

                resetSubmitButton();
                return;
            }
        }


        // =========================
        // VALIDATE OUTPASS
        // =========================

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

                resetSubmitButton();
                return;
            }

            const destination =
                document.getElementById("destination").value.trim();

            const reason =
                document.getElementById("outpassReason").value.trim();

            if (!destination || !reason) {

                bookingMessage.textContent =
                    "Please complete all outpass details.";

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

        bookingMessage.textContent =
            "Connecting to SMART Q and booking your token...";

        try {

            const response = await fetch(
                `${API_BASE_URL}/book-token`,
                {
                    method: "POST",

                    // Do not manually set Content-Type.
                    // Browser automatically adds the multipart boundary.

                    body: formData
                }
            );

            const data = await response.json();

            if (!response.ok) {

                bookingMessage.textContent =
                    data.error || "Token booking failed.";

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

                bookingMessage.textContent =
                    `Token ${data.token_number} booked. Your medical certificate is awaiting hospital verification.`;

            } else {

                bookingMessage.textContent =
                    `Token ${data.token_number} booked successfully!`;
            }


            // =========================
            // REDIRECT
            // =========================

            setTimeout(function () {

                window.location.href = "/dashboard";

            }, 1500);

        } catch (error) {

            console.error("Booking error:", error);

            bookingMessage.textContent =
                "Cannot connect to SMART Q backend. Please check whether Flask is running.";

            resetSubmitButton();
        }

    });


    // Initialize emergency visibility.
    updateEmergencyVisibility();

});
