const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'bookings.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Seed initial events and seat maps if bookings.json does not exist
function initStore() {
  if (fs.existsSync(DATA_FILE)) return;

  const createSeatMap = (rows, cols, vipRows = []) => {
    const seats = [];
    for (let r = 0; r < rows; r++) {
      const rowLetter = String.fromCharCode(65 + r);
      const isVip = vipRows.includes(rowLetter);
      for (let c = 1; c <= cols; c++) {
        seats.push({
          id: `${rowLetter}${c}`,
          row: rowLetter,
          number: c,
          tier: isVip ? 'VIP' : 'Standard',
          booked: false
        });
      }
    }
    return seats;
  };

  const initialData = {
    events: [
      {
        id: 'evt-1',
        title: 'Dune: Part Three (IMAX 70mm)',
        venue: 'Screen 1 - Grand Auditorium',
        date: '2026-12-18 19:30',
        prices: { Standard: 14, VIP: 24 },
        seats: createSeatMap(6, 10, ['E', 'F'])
      },
      {
        id: 'evt-2',
        title: 'Synthwave Live: Midnight Runners',
        venue: 'Main Arena Stage',
        date: '2026-12-20 21:00',
        prices: { Standard: 35, VIP: 65 },
        seats: createSeatMap(6, 10, ['A', 'B'])
      },
      {
        id: 'evt-3',
        title: 'AI & Distributed Systems Summit',
        venue: 'Convention Hall B',
        date: '2026-12-22 09:00',
        prices: { Standard: 50, VIP: 110 },
        seats: createSeatMap(5, 8, ['A'])
      }
    ],
    bookings: []
  };

  fs.writeFileSync(DATA_FILE, JSON.stringify(initialData, null, 2));
}

function readStore() {
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function writeStore(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

initStore();

// GET all events (summary)
app.get('/api/events', (req, res) => {
  const store = readStore();
  const summary = store.events.map(({ id, title, venue, date, prices, seats }) => ({
    id,
    title,
    venue,
    date,
    prices,
    availableSeats: seats.filter(s => !s.booked).length,
    totalSeats: seats.length
  }));
  res.json(summary);
});

// GET single event with full seat layout
app.get('/api/events/:id', (req, res) => {
  const store = readStore();
  const event = store.events.find(e => e.id === req.params.id);
  if (!event) return res.status(404).json({ error: 'Event not found' });
  res.json(event);
});

// POST create a booking
app.post('/api/bookings', (req, res) => {
  const { eventId, customerName, customerEmail, seatIds } = req.body;

  if (!eventId || !customerName || !customerEmail || !Array.isArray(seatIds) || seatIds.length === 0) {
    return res.status(400).json({ error: 'Name, email, event, and at least one seat are required.' });
  }

  const store = readStore();
  const event = store.events.find(e => e.id === eventId);
  if (!event) return res.status(404).json({ error: 'Event not found.' });

  // Verify every requested seat exists and is still available
  const selectedSeats = [];
  for (const seatId of seatIds) {
    const seat = event.seats.find(s => s.id === seatId);
    if (!seat) return res.status(400).json({ error: `Invalid seat: ${seatId}` });
    if (seat.booked) return res.status(409).json({ error: `Seat ${seatId} was just booked by someone else.` });
    selectedSeats.push(seat);
  }

  // Mark seats booked and calculate total
  let totalAmount = 0;
  selectedSeats.forEach(seat => {
    seat.booked = true;
    totalAmount += event.prices[seat.tier];
  });

  const booking = {
    bookingId: 'BK-' + Math.random().toString(36).substring(2, 8).toUpperCase(),
    eventId: event.id,
    eventTitle: event.title,
    venue: event.venue,
    date: event.date,
    customerName: customerName.trim(),
    customerEmail: customerEmail.trim(),
    seats: selectedSeats.map(s => ({ id: s.id, tier: s.tier, price: event.prices[s.tier] })),
    totalAmount,
    createdAt: new Date().toISOString()
  };

  store.bookings.unshift(booking);
  writeStore(store);

  res.status(201).json(booking);
});

// GET all bookings
app.get('/api/bookings', (req, res) => {
  const store = readStore();
  res.json(store.bookings);
});

// DELETE cancel a booking and release seats
app.delete('/api/bookings/:bookingId', (req, res) => {
  const store = readStore();
  const index = store.bookings.findIndex(b => b.bookingId === req.params.bookingId);
  if (index === -1) return res.status(404).json({ error: 'Booking not found.' });

  const [cancelled] = store.bookings.splice(index, 1);
  const event = store.events.find(e => e.id === cancelled.eventId);

  if (event) {
    cancelled.seats.forEach(bookedSeat => {
      const seat = event.seats.find(s => s.id === bookedSeat.id);
      if (seat) seat.booked = false;
    });
  }

  writeStore(store);
  res.json({ message: 'Booking cancelled and seats released.', bookingId: cancelled.bookingId });
});

app.listen(PORT, () => {
  console.log(`Ticket Booking App running at http://localhost:${PORT}`);
});