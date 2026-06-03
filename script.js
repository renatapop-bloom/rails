const routes = [
  {
    id: "MAN-LEE",
    from: "Manchester Piccadilly",
    to: "Leeds",
    duration: "1h 12m",
    stops: "Direct",
    fares: [
      { id: "MAN-LEE-0832-ADV", depart: "08:32", arrive: "09:44", type: "Advance Single", price: 8.7 },
      { id: "MAN-LEE-0902-OFF", depart: "09:02", arrive: "10:18", type: "Off-Peak Single", price: 12.4 },
      { id: "MAN-LEE-0945-ANY", depart: "09:45", arrive: "10:56", type: "Anytime Day Single", price: 18.9 }
    ]
  },
  {
    id: "YRK-NCL",
    from: "York",
    to: "Newcastle",
    duration: "59m",
    stops: "Direct",
    fares: [
      { id: "YRK-NCL-0814-ADV", depart: "08:14", arrive: "09:13", type: "Advance Single", price: 10.2 },
      { id: "YRK-NCL-0919-OFF", depart: "09:19", arrive: "10:20", type: "Off-Peak Single", price: 15.6 },
      { id: "YRK-NCL-1041-ANY", depart: "10:41", arrive: "11:42", type: "Anytime Day Single", price: 23.8 }
    ]
  },
  {
    id: "LIV-BPN",
    from: "Liverpool Lime Street",
    to: "Blackpool North",
    duration: "1h 21m",
    stops: "1 change",
    fares: [
      { id: "LIV-BPN-0807-ADV", depart: "08:07", arrive: "09:28", type: "Advance Single", price: 9.9 },
      { id: "LIV-BPN-0940-OFF", depart: "09:40", arrive: "11:07", type: "Off-Peak Single", price: 13.5 },
      { id: "LIV-BPN-1716-ANY", depart: "17:16", arrive: "18:38", type: "Anytime Day Single", price: 20.4 }
    ]
  }
];

const fallbackFares = [
  { id: "GEN-0808-ADV", depart: "08:08", arrive: "09:28", duration: "1h 20m", stops: "Direct", type: "Advance Single", price: 11.8 },
  { id: "GEN-0942-OFF", depart: "09:42", arrive: "11:10", duration: "1h 28m", stops: "1 change", type: "Off-Peak Single", price: 16.3 },
  { id: "GEN-1733-ANY", depart: "17:33", arrive: "19:01", duration: "1h 28m", stops: "Direct", type: "Anytime Day Single", price: 22.7 }
];

const state = {
  cart: [],
  lastSearch: null,
  eventLog: loadStoredEvents()
};

const currency = new Intl.NumberFormat("en-GB", {
  currency: "GBP",
  style: "currency"
});

const elements = {
  form: document.querySelector("#booking-form"),
  from: document.querySelector("#from-station"),
  to: document.querySelector("#to-station"),
  date: document.querySelector("#travel-date"),
  time: document.querySelector("#travel-time"),
  passengers: document.querySelector("#passengers"),
  railcard: document.querySelector("#railcard"),
  swap: document.querySelector("#swap-route"),
  heroBuy: document.querySelector("#hero-buy"),
  results: document.querySelector("#ticket-results"),
  resultsSummary: document.querySelector("#results-summary"),
  basketItems: document.querySelector("#basket-items"),
  basketTotal: document.querySelector("#basket-total"),
  basketStatus: document.querySelector("#basket-status"),
  cartCount: document.querySelector("#cart-count"),
  checkout: document.querySelector("#checkout-button"),
  eventLog: document.querySelector("#event-log"),
  clearEvents: document.querySelector("#clear-events"),
  toast: document.querySelector("#toast")
};

const isResultsPage = document.body.classList.contains("results-page");

function init() {
  const search = getInitialSearchPayload();
  setFormValues(search);

  elements.form.addEventListener("submit", handleSearch);
  elements.swap.addEventListener("click", swapRoute);
  elements.heroBuy?.addEventListener("click", () => {
    elements.form.scrollIntoView({ behavior: "smooth", block: "center" });
    trackEvent("promo_click", {
      promo_id: "family-fares",
      promo_name: "Little'uns get big savings"
    });
  });
  elements.checkout?.addEventListener("click", completeBooking);
  elements.clearEvents?.addEventListener("click", () => {
    state.eventLog = [];
    persistEvents();
    renderEvents();
  });

  if (isResultsPage) {
    state.lastSearch = search;
    if (hasRoute(search)) {
      renderResults(buildResults(search), search);
    } else {
      renderEmptyResults();
    }
  }
  renderBasket();
  trackEvent("page_view", {
    page_type: isResultsPage ? "ticket_results" : "homepage",
    demo_site: "northern_railway_mockup"
  });

  if (window.lucide) {
    window.lucide.createIcons();
  }
}

function getInitialSearchPayload() {
  const params = new URLSearchParams(window.location.search);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  return {
    from: params.get("from") || "",
    to: params.get("to") || "",
    date: params.get("date") || tomorrow.toISOString().slice(0, 10),
    time: params.get("time") || "08:00",
    passengers: Number(params.get("passengers") || 1),
    railcard: params.get("railcard") || "none"
  };
}

function setFormValues(search) {
  elements.from.value = search.from;
  elements.to.value = search.to;
  elements.date.value = search.date;
  elements.time.value = search.time;
  elements.passengers.value = String(search.passengers);
  elements.railcard.value = search.railcard;
}

function getSearchPayload() {
  return {
    from: elements.from.value.trim(),
    to: elements.to.value.trim(),
    date: elements.date.value,
    time: elements.time.value,
    passengers: Number(elements.passengers.value),
    railcard: elements.railcard.value
  };
}

function handleSearch(event) {
  event.preventDefault();
  const search = getSearchPayload();

  if (!hasRoute(search)) {
    showToast("Please choose where you are travelling from and to");
    return;
  }

  if (search.from === search.to) {
    showToast("Please choose two different stations");
    return;
  }

  state.lastSearch = search;
  const results = buildResults(search);

  trackEvent("route_search", {
    ...search,
    results_count: results.length
  });

  if (!isResultsPage) {
    window.location.href = `tickets.html?${new URLSearchParams({
      from: search.from,
      to: search.to,
      date: search.date,
      time: search.time,
      passengers: String(search.passengers),
      railcard: search.railcard
    }).toString()}`;
    return;
  }

  renderResults(results, search);
  window.history.replaceState({}, "", `tickets.html?${new URLSearchParams({
    from: search.from,
    to: search.to,
    date: search.date,
    time: search.time,
    passengers: String(search.passengers),
    railcard: search.railcard
  }).toString()}`);
  showToast(`Showing tickets from ${search.from} to ${search.to}`);
}

function buildResults(search) {
  const matchingRoute = routes.find((route) => {
    const forward = route.from === search.from && route.to === search.to;
    const reverse = route.from === search.to && route.to === search.from;
    return forward || reverse;
  });

  const baseFares = matchingRoute
    ? matchingRoute.fares.map((fare) => ({
        ...fare,
        duration: matchingRoute.duration,
        stops: matchingRoute.stops
      }))
    : fallbackFares;

  const railcardMultiplier = search.railcard === "none" ? 1 : 0.67;
  const passengerMultiplier = search.passengers;
  const routeId = `${slug(search.from)}-${slug(search.to)}`;

  return baseFares.map((fare, index) => ({
    ...fare,
    id: `${routeId}-${fare.id}-${index}`,
    from: search.from,
    to: search.to,
    date: search.date,
    passengers: search.passengers,
    railcard: search.railcard,
    price: roundFare(fare.price * railcardMultiplier * passengerMultiplier)
  }));
}

function renderResults(results, search = getSearchPayload()) {
  if (!elements.results || !elements.resultsSummary) return;

  elements.resultsSummary.textContent = `${search.from} to ${search.to}, ${formatDate(search.date)}`;
  elements.results.innerHTML = results
    .map(
      (ticket) => `
        <article class="ticket-card">
          <div>
            <div class="journey-time">
              <div class="time-block">
                <strong>${ticket.depart}</strong>
                <span>${ticket.from}</span>
              </div>
              <div class="journey-line" aria-hidden="true"><span></span></div>
              <div class="time-block">
                <strong>${ticket.arrive}</strong>
                <span>${ticket.to}</span>
              </div>
            </div>
            <p class="ticket-meta">${ticket.duration} · ${ticket.stops} · ${ticket.type}</p>
          </div>
          <div class="fare">
            <strong>${currency.format(ticket.price)}</strong>
            <button class="secondary-button" type="button" data-add-ticket="${ticket.id}">Add ticket</button>
          </div>
        </article>
      `
    )
    .join("");

  elements.results.querySelectorAll("[data-add-ticket]").forEach((button) => {
    button.addEventListener("click", () => {
      const ticket = results.find((item) => item.id === button.dataset.addTicket);
      addToBasket(ticket);
    });
  });
}

function renderEmptyResults() {
  if (!elements.results || !elements.resultsSummary) return;

  elements.resultsSummary.textContent = "Choose a route to compare tickets.";
  elements.results.innerHTML = `
    <article class="empty-results">
      <strong>Start by selecting your stations</strong>
      <p>Pick a departure and destination above, then update tickets to see available journeys.</p>
    </article>
  `;
}

function addToBasket(ticket) {
  state.cart.push(ticket);
  trackEvent("add_to_cart", ticketPayload(ticket));
  renderBasket();
  showToast(`${ticket.type} added to basket`);
}

function renderBasket() {
  const total = state.cart.reduce((sum, ticket) => sum + ticket.price, 0);
  const itemCount = state.cart.length;

  if (elements.cartCount) {
    elements.cartCount.textContent = itemCount;
  }

  if (!elements.basketItems || !elements.basketStatus || !elements.basketTotal || !elements.checkout) {
    return;
  }

  elements.basketStatus.textContent = itemCount ? `${itemCount} item${itemCount === 1 ? "" : "s"}` : "Empty";
  elements.basketTotal.textContent = currency.format(total);
  elements.checkout.disabled = itemCount === 0;

  if (!itemCount) {
    elements.basketItems.innerHTML = "<p>No tickets yet. Search a route and add one to the basket.</p>";
    return;
  }

  elements.basketItems.innerHTML = state.cart
    .map(
      (ticket, index) => `
        <div class="basket-item">
          <strong>${ticket.from} to ${ticket.to}</strong>
          <div>
            <span>${ticket.depart} · ${ticket.type}</span>
            <button class="link-button" type="button" data-remove-ticket="${index}">Remove</button>
          </div>
        </div>
      `
    )
    .join("");

  elements.basketItems.querySelectorAll("[data-remove-ticket]").forEach((button) => {
    button.addEventListener("click", () => {
      const [ticket] = state.cart.splice(Number(button.dataset.removeTicket), 1);
      trackEvent("remove_from_cart", ticketPayload(ticket));
      renderBasket();
      showToast("Ticket removed");
    });
  });
}

function completeBooking() {
  if (!state.cart.length) return;
  const payload = basketPayload();
  trackEvent("purchase", {
    ...payload,
    booking_reference: `NRD-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
  });
  state.cart = [];
  renderBasket();
  showToast("Demo booking completed");
}

function swapRoute() {
  const from = elements.from.value;
  elements.from.value = elements.to.value;
  elements.to.value = from;
  const search = getSearchPayload();
  if (isResultsPage && hasRoute(search)) {
    renderResults(buildResults(search), search);
  }
  trackEvent("route_swap", {
    from: search.from,
    to: search.to
  });
}

function hasRoute(search) {
  return Boolean(search.from && search.to);
}

function ticketPayload(ticket) {
  return {
    item_id: ticket.id,
    route_from: ticket.from,
    route_to: ticket.to,
    travel_date: ticket.date,
    depart_time: ticket.depart,
    arrive_time: ticket.arrive,
    fare_type: ticket.type,
    price: ticket.price,
    currency: "GBP",
    passengers: ticket.passengers,
    railcard: ticket.railcard
  };
}

function basketPayload() {
  const items = state.cart.map(ticketPayload);
  const total = roundFare(state.cart.reduce((sum, ticket) => sum + ticket.price, 0));
  return {
    items,
    total_price: total,
    total_quantity: items.length,
    currency: "GBP",
    routes: [...new Set(items.map((item) => `${item.route_from} to ${item.route_to}`))].join(", ")
  };
}

function trackEvent(eventName, payload = {}) {
  const eventPayload = {
    ...payload,
    page_url: window.location.href,
    demo_site: "northern_railway_mockup",
    event_timestamp: new Date().toISOString()
  };

  if (window.exponea && typeof window.exponea.track === "function") {
    window.exponea.track(eventName, eventPayload);
  }

  state.eventLog.unshift({
    eventName,
    summary: summarizeEvent(eventName, eventPayload),
    payload: eventPayload,
    time: new Date().toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    })
  });
  state.eventLog = state.eventLog.slice(0, 10);
  persistEvents();
  renderEvents();
}

function renderEvents() {
  if (!elements.eventLog) return;

  if (!state.eventLog.length) {
    elements.eventLog.innerHTML = '<li><span>No tracking events yet.</span></li>';
    return;
  }

  elements.eventLog.innerHTML = state.eventLog
    .map(
      (event) => `
        <li>
          <strong>${event.eventName}<time>${event.time}</time></strong>
          <span>${event.summary}</span>
        </li>
      `
    )
    .join("");
}

function summarizeEvent(eventName, payload) {
  const labels = {
    page_view: "Page view",
    route_search: `Route search from ${payload.from} to ${payload.to}`,
    add_to_cart: `Add to cart: ${payload.route_from} to ${payload.route_to}`,
    remove_from_cart: `Remove from cart: ${payload.route_from} to ${payload.route_to}`,
    purchase: `Booking completed for ${payload.routes || "selected train ticket"}`,
    promo_click: "Family fares promo clicked",
    route_swap: `Route swapped to ${payload.from} to ${payload.to}`
  };

  return labels[eventName] || eventName.replaceAll("_", " ");
}

function loadStoredEvents() {
  try {
    return JSON.parse(sessionStorage.getItem("northern_demo_events") || "[]");
  } catch {
    return [];
  }
}

function persistEvents() {
  sessionStorage.setItem("northern_demo_events", JSON.stringify(state.eventLog));
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("is-visible");
  window.setTimeout(() => elements.toast.classList.remove("is-visible"), 2200);
}

function slug(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function roundFare(value) {
  return Math.round(value * 100) / 100;
}

function formatDate(value) {
  if (!value) return "next available";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric"
  }).format(new Date(`${value}T12:00:00`));
}

init();
