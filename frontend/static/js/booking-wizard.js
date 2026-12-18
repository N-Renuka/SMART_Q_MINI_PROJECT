document.addEventListener("DOMContentLoaded", function () {

    const form = document.getElementById("bookingForm");

    if (!form) return;

    const industry = document.getElementById("industry");
    const category = document.getElementById("category");
    const service = document.getElementById("specificService");

    const categorySection = document.getElementById("categorySection");
    const serviceSection = document.getElementById("serviceSection");
    const detailsSection = document.getElementById("detailsSection");

    if (!industry || !category || !service) return;

    let currentStep = 1;

    // Hide original dropdowns but retain them for booking.js.
    industry.classList.add("wizard-hidden-select");
    category.classList.add("wizard-hidden-select");
    service.classList.add("wizard-hidden-select");

    // Create wizard container.
    const wizard = document.createElement("div");
    wizard.id = "bookingWizard";

    wizard.innerHTML = `
        <div class="wizard-progress">
            <div class="wizard-progress-fill" id="wizardProgressFill"></div>
        </div>

        <div class="wizard-step-label" id="wizardStepLabel">
            STEP 1 OF 4
        </div>

        <div class="wizard-screen" id="industryScreen">
            <h3>Step 1: Choose Your Industry</h3>
            <p>Select the service sector you want to visit.</p>
            <div class="wizard-card-grid" id="industryCards"></div>
        </div>

        <div class="wizard-screen" id="categoryScreen" hidden>
            <h3>Step 2: Choose a Category</h3>
            <p>Select the category that matches your requirement.</p>
            <div class="wizard-card-grid" id="categoryCards"></div>
        </div>

        <div class="wizard-screen" id="serviceScreen" hidden>
            <h3>Step 3: Choose a Specific Service</h3>
            <p>Select the exact service you need.</p>
            <div class="wizard-card-grid" id="serviceCards"></div>
        </div>

        <div class="wizard-screen" id="detailsScreen" hidden>
            <h3>Step 4: Enter Your Details</h3>
            <p>Complete the information below to book your token.</p>
        </div>
    `;

    const heading = form.querySelector(".eyebrow");
    const title = form.querySelector("h2");
    const description = form.querySelector(".muted");

    heading.after(wizard);

    // Move existing booking fields into their respective screens.
    const industryHeading = form.querySelector("h3");
    const industryLabel = form.querySelector('label[for="industry"]');

    const industryScreen = wizard.querySelector("#industryScreen");
    const categoryScreen = wizard.querySelector("#categoryScreen");
    const serviceScreen = wizard.querySelector("#serviceScreen");
    const detailsScreen = wizard.querySelector("#detailsScreen");

    if (industryHeading) industryHeading.remove();
    if (industryLabel) industryLabel.remove();

    // Existing selects remain available for booking.js.
    industryScreen.appendChild(industry);

    const categoryLabel = form.querySelector('label[for="category"]');
    const serviceLabel = form.querySelector('label[for="specificService"]');

    if (categoryLabel) categoryLabel.remove();
    if (serviceLabel) serviceLabel.remove();

    categoryScreen.appendChild(category);
    serviceScreen.appendChild(service);

    // Move existing details section into step 4.
    detailsScreen.appendChild(detailsSection);

    // Create navigation controls.
    function addNavigation(screen, showBack, showNext) {

        const navigation = document.createElement("div");
        navigation.className = "wizard-navigation";

        navigation.innerHTML = `
            ${showBack ? '<button type="button" class="wizard-back">← Back</button>' : ''}
            ${showNext ? '<button type="button" class="wizard-next">Continue →</button>' : ''}
        `;

        screen.appendChild(navigation);

        const back = navigation.querySelector(".wizard-back");
        const next = navigation.querySelector(".wizard-next");

        if (back) {
            back.addEventListener("click", function () {
                showStep(currentStep - 1);
            });
        }

        if (next) {
            next.addEventListener("click", function () {
                if (currentStep === 2 && !category.value) {
                    alert("Please select a category.");
                    return;
                }

                if (currentStep === 3 && !service.value) {
                    alert("Please select a service.");
                    return;
                }

                showStep(currentStep + 1);
            });
        }
    }

    addNavigation(industryScreen, false, true);
    addNavigation(categoryScreen, true, true);
    addNavigation(serviceScreen, true, true);
    addNavigation(detailsScreen, true, false);

    // Generate selectable cards from existing dropdown options.
    function createCards(select, container, icon, description) {

        container.innerHTML = "";

        Array.from(select.options).forEach(function (option) {

            if (!option.value) return;

            const card = document.createElement("button");

            card.type = "button";
            card.className = "wizard-option-card";

            card.innerHTML = `
                <span class="wizard-option-icon">${icon}</span>
                <strong>${option.textContent}</strong>
                <small>${description}</small>
                <span class="wizard-select-label">Select →</span>
            `;

            if (select.value === option.value) {
                card.classList.add("selected");
            }

            card.addEventListener("click", function () {

                select.value = option.value;

                select.dispatchEvent(
                    new Event("change", { bubbles: true })
                );

                container.querySelectorAll(".wizard-option-card")
                    .forEach(item => item.classList.remove("selected"));

                card.classList.add("selected");

                if (select === industry) {

                    // Allow existing booking.js to populate categories.
                    setTimeout(function () {

                        createCards(
                            category,
                            document.getElementById("categoryCards"),
                            "📂",
                            "Choose this category"
                        );

                        showStep(2);

                    }, 50);
                }

                if (select === category) {

                    setTimeout(function () {

                        createCards(
                            service,
                            document.getElementById("serviceCards"),
                            "✨",
                            "Choose this service"
                        );

                        showStep(3);

                    }, 50);
                }

                if (select === service) {
                    showStep(4);
                }

            });

            container.appendChild(card);
        });
    }

    // Display selected screen.
    function showStep(step) {

        if (step < 1 || step > 4) return;

        currentStep = step;

        document.querySelectorAll(".wizard-screen").forEach(function (screen) {
            screen.hidden = true;
        });

        const screens = [
            industryScreen,
            categoryScreen,
            serviceScreen,
            detailsScreen
        ];

        screens[step - 1].hidden = false;

        document.getElementById("wizardStepLabel").textContent =
            `STEP ${step} OF 4`;

        document.getElementById("wizardProgressFill").style.width =
            `${step * 25}%`;

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }

    // Initial industry cards.
    createCards(
        industry,
        document.getElementById("industryCards"),
        "🏢",
        "Explore available services"
    );

    // Update category cards if industry changes.
    industry.addEventListener("change", function () {

        setTimeout(function () {

            createCards(
                category,
                document.getElementById("categoryCards"),
                "📂",
                "Choose this category"
            );

        }, 50);

    });

    category.addEventListener("change", function () {

        setTimeout(function () {

            createCards(
                service,
                document.getElementById("serviceCards"),
                "✨",
                "Choose this service"
            );

        }, 50);

    });

    showStep(1);

});
