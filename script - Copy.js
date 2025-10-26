let map;
let markers = [];
let facilities = [];
let currentOverlay = null;

	const campusCenter = { lat: 14.7266600088432, lng: 121.0367619757432 };
	const zoom =20; 
	const mapyypeid ="roadmap";
	  const campus = { lat: 14.5995, lng: 120.9842 }; // example: Manila


// Sample overlay bounds (lat/lng area of your campus)
// ⚠️ Adjust mo ito ayon sa tunay na sukat/location ng floor image mo
const overlayBounds = {
  north: 14.72717,
  south: 14.72611,
  east: 121.03724,
  west: 121.03624,
};

// Initialize Map
async function initMap() {

  map = new google.maps.Map(document.getElementById("map"), {
    center: campusCenter,
    zoom: zoom,
    mapTypeId: mapyypeid,
  });

  // Load facility data
  const res = await fetch("data/facilities.json");
  facilities = await res.json();

  // Initialize floor 1
  showMarkersForFloor(1);
  showFloorOverlay(1);

  // Event listeners
  document.getElementById("floor-select").addEventListener("change", (e) => {
    const floor = parseInt(e.target.value);
    showMarkersForFloor(floor);
    showFloorOverlay(floor);
  });

  document.getElementById("search-input").addEventListener("input", handleSearch);

  enableUserGPS();
  makeModalMovable();
}

// Show markers for selected floor
function showMarkersForFloor(floor) {
  clearMarkers();

  facilities
    .filter(f => f.floor === floor)
    .forEach(fac => {
      const marker = new google.maps.Marker({
        position: { lat: fac.lat, lng: fac.lng },
        map,
        title: `${fac.name} (Floor ${fac.floor})`,
      });
      markers.push(marker);
    });
}

// Show floor overlay image
function showFloorOverlay(floor) {
  if (currentOverlay) {
    currentOverlay.setMap(null);
  }

  const imageUrl = `images/floor${floor}.png`;
  currentOverlay = new google.maps.GroundOverlay(imageUrl, overlayBounds, {
    opacity: 0.65,
  });
  currentOverlay.setMap(map);
}

// Search facility
function handleSearch(e) {
  const term = e.target.value.toLowerCase();
  const resultsDiv = document.getElementById("search-results");
  resultsDiv.innerHTML = "";

  if (!term) return;

  const matches = facilities.filter(f => f.name.toLowerCase().includes(term));
  matches.forEach(m => {
    const item = document.createElement("div");
    item.textContent = `${m.name} (Floor ${m.floor})`;
    item.onclick = () => {
      document.getElementById("floor-select").value = m.floor;
      showMarkersForFloor(m.floor);
      showFloorOverlay(m.floor);
      map.panTo({ lat: m.lat, lng: m.lng });
      map.setZoom(20);
      resultsDiv.innerHTML = "";
      document.getElementById("search-input").value = m.name;
    };
    resultsDiv.appendChild(item);
  });
}

// Clear all markers
function clearMarkers() {
  markers.forEach(m => m.setMap(null));
  markers = [];
}

// Enable GPS
function enableUserGPS() {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(pos => {
      const userLoc = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
      };
      new google.maps.Marker({
        position: userLoc,
        map,
        title: "You are here",
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: "#00f",
          fillOpacity: 0.8,
          strokeColor: "#fff",
          strokeWeight: 2,
        },
      });
    });
  }
}

// Movable modal
function makeModalMovable() {
  const modal = document.getElementById("search-modal");
  let offsetX, offsetY, isDragging = false;

  modal.addEventListener("mousedown", (e) => {
    isDragging = true;
    offsetX = e.clientX - modal.offsetLeft;
    offsetY = e.clientY - modal.offsetTop;
  });

  document.addEventListener("mousemove", (e) => {
    if (isDragging) {
      modal.style.left = `${e.clientX - offsetX}px`;
      modal.style.top = `${e.clientY - offsetY}px`;
    }
  });

  document.addEventListener("mouseup", () => isDragging = false);
}
