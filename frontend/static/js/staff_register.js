
document.addEventListener("DOMContentLoaded", function () {

    const industrySelect = document.getElementById("industry");
    const workRoleSelect = document.getElementById("workRole");

    const roles = {

        "Hospital": [
            "Doctor",
            "Nurse",
            "Receptionist",
            "Pharmacist",
            "Lab Technician",
            "Ward Assistant",
            "Billing Staff"
        ],

        "Bank": [
            "Bank Manager",
            "Cashier",
            "Bank Clerk",
            "Account Officer",
            "Loan Officer",
            "Customer Service Executive"
        ],

        "College": [
            "Professor",
            "Lecturer",
            "Assistant Professor",
            "Lab Assistant",
            "Librarian",
            "Office Staff"
        ],

        "Government Office": [
            "Government Officer",
            "Clerk",
            "Data Entry Operator",
            "Receptionist",
            "Section Officer"
        ],

        "Post Office": [
            "Postmaster",
            "Postal Assistant",
            "Mail Guard",
            "Counter Clerk"
        ],

        "Railway Station": [
            "Station Master",
            "Ticket Booking Clerk",
            "Reservation Clerk",
            "Enquiry Staff"
        ],

        "Other": [
            "Manager",
            "Receptionist",
            "Customer Service Staff",
            "Other"
        ]
    };


    industrySelect.addEventListener("change", function () {

        const selectedIndustry = industrySelect.value;

        workRoleSelect.innerHTML =
            '<option value="">Select your work role</option>';

        if (roles[selectedIndustry]) {

            roles[selectedIndustry].forEach(function (role) {

                const option = document.createElement("option");

                option.value = role;
                option.textContent = role;

                workRoleSelect.appendChild(option);

            });

            workRoleSelect.disabled = false;

        } else {

            workRoleSelect.disabled = true;

        }

    });


    // STAFF REGISTRATION

    const staffRegisterForm =
        document.getElementById("staffRegisterForm");

    staffRegisterForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const name = document.getElementById("staffName").value.trim();
        const email = document.getElementById("staffEmail").value.trim();
        const phone = document.getElementById("staffPhone").value.trim();
        const staffId = document.getElementById("staffId").value.trim();

        const selectedIndustry = industrySelect.value;

const industryMap = {
    "Government Office": "Government",
    "College": "Outpass"
};

const industry = industryMap[selectedIndustry] || selectedIndustry;

        const institutionName =
            document.getElementById("institutionName").value.trim();

        const workRole = workRoleSelect.value;

        const password =
            document.getElementById("staffPassword").value;

        const confirmPassword =
            document.getElementById("confirmPassword").value;

        const message =
            document.getElementById("staffRegisterMessage");


        if (!institutionName) {
            message.textContent = "Please enter your institution name.";
            message.style.color = "red";
            return;
        }

        if (!industry || !workRole) {
            message.textContent = "Please select your industry and work role.";
            message.style.color = "red";
            return;
        }

        if (password !== confirmPassword) {
            message.textContent = "Passwords do not match!";
            message.style.color = "red";
            return;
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
                    password: password

                })

            });

            const result = await response.json();

            if (response.ok) {

                message.textContent =
                    "Registration successful! Redirecting to login...";

                message.style.color = "green";

                setTimeout(function () {
                    window.location.href = "/staff-login";
                }, 1500);

            } else {

                message.textContent =
                    result.error || "Registration failed.";

                message.style.color = "red";

            }

        } catch (error) {

            message.textContent = "Unable to connect to server.";
            message.style.color = "red";

            console.error(error);

        }

    });

});
