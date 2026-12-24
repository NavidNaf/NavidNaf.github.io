// Replace this URL with your actual Worker URL.
const API =
    "https://pdf-download-api.dec-anomaly-report.workers.dev";

const form =
    document.getElementById("download-form");

const button =
    document.getElementById("download-button");

const statusMessage =
    document.getElementById("status");

const counter =
    document.getElementById("download-count");

// Retrieve the current download count.
async function updateCounter() {
    try {
        const response = await fetch(`${API}/count`);

        if (!response.ok) {
            throw new Error("Counter unavailable.");
        }

        const data = await response.json();

        counter.textContent =
            Number(data.count).toLocaleString();

    } catch (error) {
        console.error("Could not load download count.");
    }
}

// Handle form submission.
form.addEventListener("submit", async (event) => {

    event.preventDefault();

    const formData = new FormData(form);

    const turnstileToken = formData.get(
        "cf-turnstile-response"
    );

    if (!turnstileToken) {
        statusMessage.textContent =
            "Please complete human verification.";

        return;
    }

    button.disabled = true;
    button.textContent = "Preparing download...";
    statusMessage.textContent = "";

    try {

        const response = await fetch(
            `${API}/download`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    name: formData.get("name"),

                    affiliation:
                        formData.get("affiliation"),

                    turnstileToken
                })
            }
        );

        if (!response.ok) {

            const error = await response.json()
                .catch(() => ({}));

            throw new Error(
                error.error ||
                "Unable to download the document."
            );
        }

        // Ensure the response is a PDF.
        if (
            !response.headers.get("Content-Type")
            ?.startsWith("application/pdf")
        ) {
            throw new Error(
                "Unexpected server response."
            );
        }

        // Retrieve the PDF data.
        const blob = await response.blob();

        // Create a temporary browser-local URL.
        const fileURL = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = fileURL;
        link.download = "report.pdf";

        document.body.appendChild(link);

        link.click();
        link.remove();

        // Release the temporary browser-local URL.
        setTimeout(() => {
            URL.revokeObjectURL(fileURL);
        }, 60000);

        statusMessage.textContent =
            "Your download has been initiated.";

        form.reset();

        await updateCounter();

    } catch (error) {

        statusMessage.textContent = error.message;

    } finally {

        // Require a fresh CAPTCHA for the next request.
        if (window.turnstile) {
            try {
                window.turnstile.reset();
            } catch {}
        }

        button.disabled = false;
        button.textContent = "Download Report";
    }
});

button.disabled = false;

// Initial count.
updateCounter();

// Update the count every 60 seconds.
setInterval(() => {
    if (!document.hidden) {
        updateCounter();
    }
}, 60000);

// Refresh when the visitor returns to the tab.
document.addEventListener(
    "visibilitychange",
    () => {
        if (!document.hidden) {
            updateCounter();
        }
    }
);