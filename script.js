const reportForm = document.querySelector('#reportForm');
const toast = document.querySelector('#toast');
const modalBackdrop = document.querySelector('#modalBackdrop');
const photoInput = document.querySelector('#photoInput');
const uploadZone = document.querySelector('#uploadZone');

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
    uploadZone.classList.add('has-photo');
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
    return;
  }

  navigator.geolocation.getCurrentPosition(
    () => {
      document.querySelector('#locationTitle').textContent = 'Current location added';
      document.querySelector('#locationText').textContent = 'Coordinates captured for field routing.';
      locationButton.textContent = 'Location added';
      locationButton.disabled = true;
    },
    () => {
      document.querySelector('#locationTitle').textContent = 'Location permission needed';
      document.querySelector('#locationText').textContent = 'Enable location access or enter the ward above.';
      locationButton.textContent = 'Try again';
    }
  );
});

reportForm.addEventListener('submit', (event) => {
  event.preventDefault();
  reportForm.reset();
  document.querySelector('#uploadTitle').textContent = 'Upload a clear photo';
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3200);
});

document.querySelectorAll('.map-marker').forEach((marker) => {
  marker.addEventListener('click', () => {
    const popup = document.querySelector('#mapPopup');
    popup.querySelector('strong').textContent = marker.dataset.report;
    popup.querySelector('span').textContent = 'Tap a nearby report to see the latest status.';
  });
});

document.querySelector('#refreshMap').addEventListener('click', (event) => {
  event.currentTarget.textContent = 'Map refreshed';
  setTimeout(() => {
    event.currentTarget.innerHTML = 'Refresh map <svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/></svg>';
  }, 1400);
});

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
  document.querySelector('#signInButton').innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7 9a7 7 0 0 0-14 0"/></svg> Citizen';
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeModal();
});
