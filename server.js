const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const bookings = [];

app.post("/api/bookings", (req, res) => {
  const { name, event, tickets } = req.body;

  if (!name || !event || !Number.isInteger(tickets) || tickets < 1) {
    return res.status(400).json({ message: "Please provide a name, event, and valid ticket quantity." });
  }

  const booking = {
    id: bookings.length + 1,
    name,
    event,
    tickets,
    createdAt: new Date().toISOString()
  };

  bookings.push(booking);
  res.status(201).json({ message: "Booking received!", booking });
});

app.get("/api/bookings", (req, res) => {
  res.json(bookings);
});

app.listen(PORT, () => {
  console.log(`Ticket booking app running at http://localhost:${PORT}`);
});
