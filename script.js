const reportForm = document.querySelector('#reportForm');
const toast = document.querySelector('#toast');
const modalBackdrop = document.querySelector('#modalBackdrop');
const photoInput = document.querySelector('#photoInput');
const uploadZone = document.querySelector('#uploadZone');
const mapSelectionMessage = document.querySelector('#mapSelectionMessage');
const reportLatitude = document.querySelector('#reportLatitude');
const reportLongitude = document.querySelector('#reportLongitude');

let map;
let complaintMarkers = [];
let selectionMode = false;
let selectedReportMarker;
let activeFilter = 'all';

function escapeHTML(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

const sampleComplaints = [
  {
    id: 'UDMM-SAMPLE-001',
    title: 'Deep pothole near a busy junction',
    category: 'Road damage',
    address: 'Sample location: near MG Road, Bengaluru',
    description: 'Sample data: Large pothole causing traffic slowdown.',
    status: 'Pending',
    date: '2026-12-18',
    priority: 'Normal',
    lat: 12.9757,
    lng: 77.6064,
    sample: true
  },
  {
    id: 'UDMM-SAMPLE-002',
    title: 'Streetlight not working',
    category: 'Streetlight problems',
    address: 'Sample location: near Cubbon Park, Bengaluru',
    description: 'Sample data: Streetlight remains off after sunset.',
    status: 'In progress',
    date: '2026-12-17',
    priority: 'Normal',
    lat: 12.9767,
    lng: 77.5908,
    sample: true
  },
  {
    id: 'UDMM-SAMPLE-003',
    title: 'Drainage overflow',
    category: 'Drainage problems',
    address: 'Sample location: near Ulsoor Lake, Bengaluru',
    description: 'Sample data: Blocked drain causing water overflow.',
    status: 'Pending',
    date: '2026-12-16',
    priority: 'High',
    lat: 12.9818,
    lng: 77.6286,
    sample: true
  },
  {
    id: 'UDMM-SAMPLE-004',
    title: 'Low water pressure',
    category: 'Water supply',
    address: 'Sample location: near Indiranagar, Bengaluru',
    description: 'Sample data: Residents report low water pressure.',
    status: 'Resolved',
    date: '2026-12-15',
    priority: 'Normal',
    lat: 12.9784,
    lng: 77.6408,
    sample: true
  },
  {
    id: 'UDMM-SAMPLE-005',
    title: 'Garbage not collected',
    category: 'Garbage collection',
    address: 'Sample location: near Lalbagh, Bengaluru',
    description: 'Sample data: Overflowing collection point.',
    status: 'In progress',
    date: '2026-12-14',
    priority: 'Normal',
    lat: 12.9507,
    lng: 77.5848,
    sample: true
  },
  {
    id: 'UDMM-SAMPLE-006',
    title: 'Road surface damaged',
    category: 'Road damage',
    address: 'Sample location: near Vidhana Soudha, Bengaluru',
    description: 'Sample data: Damaged road surface after recent rain.',
    status: 'Resolved',
    date: '2026-12-13',
    priority: 'Normal',
    lat: 12.9794,
    lng: 77.5913,
    sample: true
  }
];

function getSavedComplaints() {
  try {
    const saved = JSON.parse(localStorage.getItem('udmmComplaints') || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    console.error('Could not read saved complaints:', error);
    return [];
  }
}

function saveComplaints(complaints) {
  try {
    localStorage.setItem('udmmComplaints', JSON.stringify(complaints));
  } catch (error) {
    console.error('Could not save complaint:', error);
    showToast('Could not save report', 'Your browser storage is unavailable.');
  }
}

function getAllComplaints() {
  return [...sampleComplaints, ...getSavedComplaints()];
}

function markerColor(complaint) {
  if (complaint.priority === 'High') return '#dc2626';
  if (complaint.status === 'Resolved') return '#16a34a';
  if (complaint.status === 'In progress') return '#2563eb';
  return '#f97316';
}

function createMarkerIcon(complaint) {
  const color = markerColor(complaint);
  return L.divIcon({
    className: 'udmm-marker',
    html: `<span style="background:${color}"></span>`,
    iconSize: [30, 42],
    iconAnchor: [15, 42],
    popupAnchor: [0, -38]
  });
}

function popupContent(complaint) {
  const sampleLabel = complaint.sample ? '<span class="popup-sample">Sample data</span>' : '';
  return `
    <div class="complaint-popup">
      ${sampleLabel}
      <strong>${escapeHTML(complaint.title)}</strong>
      <dl>
        <dt>Complaint ID</dt><dd>${escapeHTML(complaint.id)}</dd>
        <dt>Category</dt><dd>${escapeHTML(complaint.category)}</dd>
        <dt>Location</dt><dd>${escapeHTML(complaint.address)}</dd>
        <dt>Description</dt><dd>${escapeHTML(complaint.description)}</dd>
        <dt>Status</dt><dd><span class="popup-status">${escapeHTML(complaint.status)}</span></dd>
        <dt>Reported date</dt><dd>${escapeHTML(complaint.date)}</dd>
        <dt>Priority</dt><dd>${escapeHTML(complaint.priority)}</dd>
      </dl>
    </div>`;
}

function initializeMap() {
  if (typeof L === 'undefined') {
    document.querySelector('#leafletMap').innerHTML =
      '<div class="map-error">Leaflet could not load. Check your internet connection and refresh.</div>';
    return;
  }

  map = L.map('leafletMap', { zoomControl: true }).setView([12.9716, 77.5946], 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);

  map.on('click', (event) => {
    if (!selectionMode) return;
    setReportCoordinates(event.latlng.lat, event.latlng.lng);
    selectionMode = false;
    mapSelectionMessage.hidden = true;
    map.closePopup();
    document.querySelector('#report').scrollIntoView({ behavior: 'smooth' });
  });

  renderMapComplaints();
  setTimeout(() => map.invalidateSize(), 100);
}

function renderMapComplaints() {
  if (!map) return;
  complaintMarkers.forEach((marker) => marker.remove());
  complaintMarkers = [];

  getAllComplaints().forEach((complaint) => {
    const matchesCategory = activeFilter === 'all' ||
      complaint.category === activeFilter ||
      complaint.status === activeFilter;
    if (!matchesCategory) return;

    const marker = L.marker([complaint.lat, complaint.lng], {
      icon: createMarkerIcon(complaint),
      title: complaint.title
    }).addTo(map).bindPopup(popupContent(complaint));
    marker.complaint = complaint;
    complaintMarkers.push(marker);
  });

  renderRecentComplaints();
}

function renderRecentComplaints() {
  const recent = getAllComplaints().slice(-6).reverse();
  const container = document.querySelector('#recentComplaints');
  container.innerHTML = recent.map((complaint) => `
    <button class="feed-item" data-complaint-id="${escapeHTML(complaint.id)}">
      <span class="feed-icon" style="color:${markerColor(complaint)};background:${markerColor(complaint)}18">${complaint.status === 'Resolved' ? '✓' : '!'}</span>
      <span><strong>${escapeHTML(complaint.title)}</strong><small>${escapeHTML(complaint.category)} · ${escapeHTML(complaint.date)}</small></span>
      <i class="${complaint.status === 'Resolved' ? 'resolved' : complaint.status === 'In progress' ? 'progress' : ''}">
        ${escapeHTML(complaint.status)}
      </i>
    </button>`).join('');

  container.querySelectorAll('.feed-item').forEach((button) => {
    button.addEventListener('click', () => {
      const complaint = getAllComplaints().find((item) => item.id === button.dataset.complaintId);
      const marker = complaintMarkers.find((item) => item.complaint.id === complaint.id);
      if (marker) {
        map.flyTo([complaint.lat, complaint.lng], 15);
        marker.openPopup();
      }
    });
  });
}

function setReportCoordinates(lat, lng) {
  reportLatitude.value = lat.toFixed(6);
  reportLongitude.value = lng.toFixed(6);
  document.querySelector('#locationTitle').textContent = 'Complaint location added';
  document.querySelector('#locationText').textContent =
    `Latitude ${lat.toFixed(5)}, longitude ${lng.toFixed(5)}`;
  document.querySelector('#locationButton').textContent = 'Use my location';
  document.querySelector('#locationButton').disabled = false;
  document.querySelector('#pickMapLocation').textContent = 'Location selected';

  if (selectedReportMarker) selectedReportMarker.remove();
  if (!map) return;
  selectedReportMarker = L.marker([lat, lng], {
    icon: L.divIcon({
      className: 'udmm-marker selected',
      html: '<span style="background:#f97316"></span>',
      iconSize: [30, 42],
      iconAnchor: [15, 42]
    })
  }).addTo(map).bindPopup('Selected complaint location').openPopup();
}

function showToast(title, message) {
  toast.querySelector('strong').textContent = title;
  toast.querySelector('small').textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3200);
}

document.querySelectorAll('[data-scroll]').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelector(`#${button.dataset.scroll}`).scrollIntoView({ behavior: 'smooth' });
  });
});

document.querySelectorAll('[data-section]').forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    document.querySelectorAll('[data-section]').forEach((item) => item.classList.remove('active'));
    document.querySelectorAll(`[data-section="${link.dataset.section}"]`).forEach((item) => item.classList.add('active'));
    document.querySelector(`#${link.dataset.section}`).scrollIntoView({ behavior: 'smooth' });
  });
});

photoInput.addEventListener('change', () => {
  if (photoInput.files[0]) {
    document.querySelector('#uploadTitle').textContent = photoInput.files[0].name;
  }
});

['dragenter', 'dragover'].forEach((eventName) => {
  uploadZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    uploadZone.classList.add('dragging');
  });
});
['dragleave', 'drop'].forEach((eventName) => {
  uploadZone.addEventListener(eventName, () => uploadZone.classList.remove('dragging'));
});
uploadZone.addEventListener('drop', (event) => {
  event.preventDefault();
  const file = event.dataTransfer.files[0];
  if (file && file.type.startsWith('image/')) {
    photoInput.files = event.dataTransfer.files;
    document.querySelector('#uploadTitle').textContent = file.name;
  }
});

document.querySelector('#locationButton').addEventListener('click', () => {
  const locationButton = document.querySelector('#locationButton');
  locationButton.textContent = 'Locating...';
  if (!navigator.geolocation) {
    locationButton.textContent = 'Location unavailable';
    showToast('Location unavailable', 'This browser does not support geolocation.');
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (position) => {
      setReportCoordinates(position.coords.latitude, position.coords.longitude);
      if (map) map.flyTo([position.coords.latitude, position.coords.longitude], 15);
      locationButton.textContent = 'Location added';
      locationButton.disabled = true;
    },
    (error) => {
      const message = error.code === 1
        ? 'Location permission was denied. Enable it in browser settings.'
        : 'Could not get your location. Try selecting it on the map.';
      document.querySelector('#locationTitle').textContent = 'Location not added';
      document.querySelector('#locationText').textContent = message;
      locationButton.textContent = 'Try again';
      showToast('Location error', message);
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  );
});

document.querySelector('#pickMapLocation').addEventListener('click', () => {
  if (!map) {
    showToast('Map unavailable', 'The interactive map could not load. Refresh the page.');
    return;
  }
  selectionMode = true;
  mapSelectionMessage.hidden = false;
  document.querySelector('#map').scrollIntoView({ behavior: 'smooth' });
  setTimeout(() => map.invalidateSize(), 300);
});

document.querySelector('#cancelMapSelection').addEventListener('click', () => {
  selectionMode = false;
  mapSelectionMessage.hidden = true;
});

reportForm.addEventListener('submit', (event) => {
  event.preventDefault();

  const lat = Number(reportLatitude.value);
  const lng = Number(reportLongitude.value);
  if (!lat || !lng) {
    showToast('Location required', 'Use your location or pick a point on the map.');
    document.querySelector('#pickMapLocation').click();
    return;
  }

  const category = document.querySelector('#category').value;
  const ward = document.querySelector('#ward').value.trim();
  const description = document.querySelector('#description').value.trim();
  const complaint = {
    id: `UDMM-${Date.now().toString().slice(-6)}`,
    title: `${category} complaint`,
    category,
    address: ward,
    description,
    status: 'Pending',
    date: new Date().toISOString().slice(0, 10),
    priority: 'Normal',
    lat,
    lng,
    sample: false
  };

  const saved = getSavedComplaints();
  saved.push(complaint);
  saveComplaints(saved);
  renderMapComplaints();
  map.flyTo([lat, lng], 15);
  const marker = complaintMarkers.find((item) => item.complaint.id === complaint.id);
  if (marker) marker.openPopup();

  reportForm.reset();
  if (selectedReportMarker) {
    selectedReportMarker.remove();
    selectedReportMarker = undefined;
  }
  reportLatitude.value = '';
  reportLongitude.value = '';
  document.querySelector('#uploadTitle').textContent = 'Upload a clear photo';
  document.querySelector('#locationTitle').textContent = 'Location not added';
  document.querySelector('#locationText').textContent = 'Use your current location or pick a point on the map.';
  document.querySelector('#pickMapLocation').textContent = 'Pick on map';
  document.querySelector('#locationButton').disabled = false;
  showToast('Report submitted', 'The complaint has been added to the live map.');
});

document.querySelectorAll('.filter-button').forEach((button) => {
  button.addEventListener('click', () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll('.filter-button').forEach((item) => item.classList.remove('active'));
    button.classList.add('active');
    renderMapComplaints();
  });
});

document.querySelector('#mapSearchForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const query = document.querySelector('#mapSearch').value.trim();
  if (!query) return;

  const searchButton = event.currentTarget.querySelector('button');
  searchButton.textContent = 'Searching...';
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(query + ' Bengaluru')}`
    );
    if (!response.ok) throw new Error('Search request failed');
    const results = await response.json();
    if (!results.length) {
      showToast('Area not found', 'Try a different Bengaluru address or landmark.');
      return;
    }
    map.flyTo([Number(results[0].lat), Number(results[0].lon)], 15);
  } catch (error) {
    console.error('Map search failed:', error);
    showToast('Search unavailable', 'Check your internet connection and try again.');
  } finally {
    searchButton.textContent = 'Search';
  }
});

document.querySelector('#locateMe').addEventListener('click', () => {
  if (!navigator.geolocation) {
    showToast('Location unavailable', 'This browser does not support geolocation.');
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (position) => {
      map.flyTo([position.coords.latitude, position.coords.longitude], 15);
      L.circleMarker([position.coords.latitude, position.coords.longitude], {
        radius: 8,
        color: '#ffffff',
        weight: 3,
        fillColor: '#2563eb',
        fillOpacity: 1
      }).addTo(map).bindPopup('You are here').openPopup();
    },
    () => showToast('Location error', 'Allow location permission or search for an area.')
  );
});

function resetFullMap() {
  if (map) map.setView([12.9716, 77.5946], 12);
}
document.querySelector('#fullMapButton').addEventListener('click', resetFullMap);
document.querySelector('#refreshMap').addEventListener('click', resetFullMap);

const openModal = () => {
  modalBackdrop.hidden = false;
  document.querySelector('#closeModal').focus();
};
const closeModal = () => {
  modalBackdrop.hidden = true;
};
document.querySelector('#signInButton').addEventListener('click', openModal);
document.querySelector('#closeModal').addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', (event) => {
  if (event.target === modalBackdrop) closeModal();
});
document.querySelector('#googleSignIn').addEventListener('click', () => {
  closeModal();
  document.querySelector('#signInButton').innerHTML =
    '<svg viewBox="0 0 24 24"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7 9a7 7 0 0 0-14 0"/></svg> Citizen';
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    selectionMode = false;
    mapSelectionMessage.hidden = true;
    closeModal();
  }
});

initializeMap();
