let events = [];
let currentEvent = null;
let selectedSeatIds = new Set();

const eventListEl = document.getElementById('eventList');
const seatGridEl = document.getElementById('seatGrid');
const selectedEventTitleEl = document.getElementById('selectedEventTitle');
const selectedSeatsListEl = document.getElementById('selectedSeatsList');
const totalPriceEl = document.getElementById('totalPrice');
const bookBtn = document.getElementById('bookBtn');
const bookingForm = document.getElementById('bookingForm');
const statusMessageEl = document.getElementById('statusMessage');
const bookingsPanel = document.getElementById('bookingsPanel');
const bookingsListEl = document.getElementById('bookingsList');
const bookingCountEl = document.getElementById('bookingCount');

async function loadEvents() {
  const res = await fetch('/api/events');
  events = await res.json();
  renderEvents();

  if (!currentEvent && events.length > 0) {
    selectEvent(events[0].id);
  } else if (currentEvent) {
    selectEvent(currentEvent.id);
  }
}

function renderEvents() {
  eventListEl.innerHTML = events.map(evt => `
    <div class="event-card ${currentEvent && currentEvent.id === evt.id ? 'active' : ''}"
         onclick="selectEvent('${evt.id}')">
      <h3>${evt.title}</h3>
      <p>${evt.venue}</p>
      <p>${evt.date}</p>
      <div class="event-meta">
        Standard $${evt.prices.Standard} · VIP $${evt.prices.VIP} · ${evt.availableSeats}/${evt.totalSeats} left
      </div>
    </div>
  `).join('');
}

async function selectEvent(eventId) {
  const res = await fetch(`/api/events/${eventId}`);
  currentEvent = await res.json();
  selectedSeatIds.clear();
  statusMessageEl.textContent = '';
  selectedEventTitleEl.textContent = `2. Select Seats — ${currentEvent.title}`;
  renderEvents();
  renderSeatMap();
  renderCheckoutSummary();
}

function renderSeatMap() {
  if (!currentEvent) return;

  // Group seats by row letter
  const rows = {};
  currentEvent.seats.forEach(seat => {
    if (!rows[seat.row]) rows[seat.row] = [];
    rows[seat.row].push(seat);
  });

  seatGridEl.innerHTML = Object.entries(rows).map(([rowLetter, seats]) => `
    <div class="seat-row">
      <span class="row-label">${rowLetter}</span>
      ${seats.map(seat => {
        const isSelected = selectedSeatIds.has(seat.id);
        const classes = [
          'seat',
          seat.tier === 'VIP' ? 'vip' : '',
          isSelected ? 'selected' : ''
        ].join(' ');

        return `
          <button type="button"
                  class="${classes}"
                  ${seat.booked ? 'disabled' : ''}
                  title="${seat.id} (${seat.tier} - $${currentEvent.prices[seat.tier]})"
                  onclick="toggleSeat('${seat.id}')">
            ${seat.number}
          </button>
        `;
      }).join('')}
    </div>
  `).join('');
}

function toggleSeat(seatId) {
  if (selectedSeatIds.has(seatId)) {
    selectedSeatIds.delete(seatId);
  } else {
    selectedSeatIds.add(seatId);
  }
  renderSeatMap();
  renderCheckoutSummary();
}

function renderCheckoutSummary() {
  if (!currentEvent || selectedSeatIds.size === 0) {
    selectedSeatsListEl.innerHTML = '<p class="muted">Click available seats on the map to begin.</p>';
    totalPriceEl.textContent = '$0';
    bookBtn.disabled = true;
    return;
  }

  let total = 0;
  const items = Array.from(selectedSeatIds).sort().map(id => {
    const seat = currentEvent.seats.find(s => s.id === id);
    const price = currentEvent.prices[seat.tier];
    total += price;
    return `
      <div class="ticket-pill">
        <span>Seat <strong>${seat.id}</strong> (${seat.tier})</span>
        <span>$${price}</span>
      </div>
    `;
  });

  selectedSeatsListEl.innerHTML = items.join('');
  totalPriceEl.textContent = `$${total}`;
  bookBtn.disabled = false;
}

bookingForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!currentEvent || selectedSeatIds.size === 0) return;

  bookBtn.disabled = true;
  statusMessageEl.textContent = 'Processing booking...';
  statusMessageEl.className = 'status-msg';

  const payload = {
    eventId: currentEvent.id,
    customerName: document.getElementById('customerName').value,
    customerEmail: document.getElementById('customerEmail').value,
    seatIds: Array.from(selectedSeatIds)
  };

  try {
    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || 'Booking failed');

    statusMessageEl.textContent = `Booked! Confirmation code: ${data.bookingId}`;
    statusMessageEl.className = 'status-msg success';
    bookingForm.reset();
    await loadEvents();
    await loadBookings();
  } catch (err) {
    statusMessageEl.textContent = err.message;
    statusMessageEl.className = 'status-msg error';
    bookBtn.disabled = false;
  }
});

async function loadBookings() {
  const res = await fetch('/api/bookings');
  const bookings = await res.json();
  bookingCountEl.textContent = bookings.length;

  if (bookings.length === 0) {
    bookingsListEl.innerHTML = '<p class="muted">No tickets booked yet.</p>';
    return;
  }

  bookingsListEl.innerHTML = bookings.map(b => `
    <div class="booking-item">
      <div>
        <strong>${b.bookingId}</strong> — ${b.eventTitle} (${b.date})<br/>
        <span class="muted">${b.customerName} (${b.customerEmail}) · Seats: ${b.seats.map(s => s.id).join(', ')} · Paid: $${b.totalAmount}</span>
      </div>
      <button class="btn-danger" onclick="cancelBooking('${b.bookingId}')">Cancel Ticket</button>
    </div>
  `).join('');
}

async function cancelBooking(bookingId) {
  await fetch(`/api/bookings/${bookingId}`, { method: 'DELETE' });
  await loadEvents();
  await loadBookings();
}

document.getElementById('toggleBookingsBtn').addEventListener('click', () => {
  bookingsPanel.classList.toggle('hidden');
});

loadEvents();
loadBookings();