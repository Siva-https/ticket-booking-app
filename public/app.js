const form = document.getElementById("booking-form");
const message = document.getElementById("message");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "Submitting booking...";

  const formData = new FormData(form);
  const payload = {
    name: formData.get("name").trim(),
    event: formData.get("event"),
    tickets: Number(formData.get("tickets"))
  };

  try {
    const response = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Booking failed.");
    }

    message.textContent = `Booking confirmed! Reference #${result.booking.id}`;
    form.reset();
  } catch (error) {
    message.textContent = error.message || "Unable to submit booking.";
  }
});
