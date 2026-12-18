
document.addEventListener("DOMContentLoaded", function () {

    const industrySelect = document.getElementById("industry");
    const workRoleSelect = document.getElementById("workRole");
    const assignedServices = document.getElementById("assignedServices");
    const staffRegisterForm = document.getElementById("staffRegisterForm");
    const message = document.getElementById("staffRegisterMessage");

    const roles = {
        Hospital: [
            "Doctor", "Nurse", "Receptionist", "Pharmacist",
            "Lab Technician", "Ward Assistant", "Billing Staff"
        ],
        Bank: [
            "Bank Manager", "Cashier", "Bank Clerk", "Account Officer",
            "Loan Officer", "Customer Service Executive"
        ],
        Government: [
            "Government Officer", "Clerk", "Data Entry Operator",
            "Receptionist", "Section Officer"
        ],
        Outpass: [
            "Warden", "Chief Warden", "Hostel Manager",
            "Outpass Officer", "Hostel Office Staff"
        ]
    };

    // Exact service names from booking.js
    const serviceData = {

        Bank: [
            "Cash Deposit",
            "Cheque Deposit",
            "Fixed Deposit",
            "Cash Withdrawal",
            "Cheque Withdrawal",
            "New Account Opening",
            "Account Details Update",
            "Account Closure",
            "Debit Card",
            "Credit Card",
            "Card Replacement",
            "Personal Loan",
            "Education Loan",
            "Home Loan",
            "Passbook Update",
            "Bank Statement",
            "KYC Update"
        ],

        Hospital: [
            "Complete Blood Count (CBC)",
            "Typhoid Test - Widal",
            "Typhidot Test",
            "Dengue NS1 Antigen",
            "Dengue Antibodies",
            "Malaria Smear",
            "Malaria Rapid Antigen",
            "CRP Test",
            "ESR Test",
            "Stool Routine",
            "Stool Culture",
            "Liver Function Test (LFT)",
            "Amylase Test",
            "Lipase Test",
            "Serum Electrolytes",
            "Kidney Function Test (KFT)",
            "Doctor Consultation",
            "General Health Checkup",
            "Follow-up Consultation"
        ],

        Government: [
            "Aadhaar Update",
            "PAN Card Services",
            "Income Certificate",
            "Caste Certificate",
            "Residence Certificate",
            "Birth Certificate",
            "Death Certificate",
            "Land Records",
            "Property Services",
            "Driving Licence",
            "Vehicle Registration",
            "Application Submission",
            "Document Verification"
        ],

        Outpass: [
            "Weekend Holiday",
            "Semester Break",
            "Festival Holiday",
            "Personal Work",
            "Shopping",
            "Bank Work",
            "Hospital Visit",
            "Medical Emergency",
            "Family Function",
            "Family Emergency",
            "Other Approved Work"
        ]
    };

    // Update work roles and services
    industrySelect.addEventListener("change", function () {

        const selectedIndustry = industrySelect.value;

        workRoleSelect.innerHTML =
            '<option value="">Select work role</option>';

        assignedServices.innerHTML = "";

        workRoleSelect.disabled = true;
        assignedServices.disabled = true;

        if (!selectedIndustry) {
            return;
        }

        // Populate roles
        (roles[selectedIndustry] || []).forEach(function (role) {

            const option = document.createElement("option");
            option.value = role;
            option.textContent = role;

            workRoleSelect.appendChild(option);
        });

        workRoleSelect.disabled = false;

        // Populate assigned services
        (serviceData[selectedIndustry] || []).forEach(function (service) {

            const option = document.createElement("option");
            option.value = service;
            option.textContent = service;

            assignedServices.appendChild(option);
        });

        assignedServices.disabled = false;
    });

    // Staff registration
    staffRegisterForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const submitButton = staffRegisterForm.querySelector(
            'button[type="submit"]'
        );

        const name = document.getElementById("staffName").value.trim();
        const email = document.getElementById("staffEmail").value.trim();
        const phone = document.getElementById("staffPhone").value.trim();
        const staffId = document.getElementById("staffId").value.trim();

        const industry = industrySelect.value;
        const institutionName =
            document.getElementById("institutionName").value.trim();

        const workRole = workRoleSelect.value;

        const selectedServices = Array.from(
            assignedServices.selectedOptions
        ).map(option => option.value);

        const password =
            document.getElementById("staffPassword").value;

        const confirmPassword =
            document.getElementById("confirmPassword").value;

        message.textContent = "";

        if (!industry || !workRole) {
            message.textContent =
                "Please select your industry and work role.";
            message.style.color = "red";
            return;
        }

        if (!institutionName) {
            message.textContent =
                "Please enter your institution name.";
            message.style.color = "red";
            return;
        }

        if (selectedServices.length === 0) {
            message.textContent =
                "Please select at least one assigned service.";
            message.style.color = "red";
            return;
        }

        if (password.length < 8) {
            message.textContent =
                "Password must contain at least 8 characters.";
            message.style.color = "red";
            return;
        }

        if (password !== confirmPassword) {
            message.textContent = "Passwords do not match.";
            message.style.color = "red";
            return;
        }

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "Registering...";
        }

        try {

            const response = await fetch("/staff-register", {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({

                    name: name,
                    email: email,
                    phone: phone,
                    staff_id: staffId,

                    industry: industry,
                    institution_name: institutionName,
                    work_role: workRole,

                    assigned_services: selectedServices,

                    password: password
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.error || "Registration failed."
                );
            }

            message.textContent =
                "Registration successful! Redirecting to login...";

            message.style.color = "green";

            setTimeout(function () {
                window.location.href = "/staff-login";
            }, 1500);

        } catch (error) {

            message.textContent = error.message;
            message.style.color = "red";

        } finally {

            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "Register as Staff";
            }
        }
    });
});
