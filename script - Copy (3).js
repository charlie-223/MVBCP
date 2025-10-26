let map;
let markers = [];
let facilities = [];
let currentOverlay = null;
let routeLine = null;


	const campusCenter = { lat: 14.7266600088432, lng: 121.0367619757432 };
	const zoom =20; 
	const mapyypeid ="roadmap";

// Floor overlay bounds — adjust these to match your building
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

  populateRouteDropdowns(); // new function

  // Initial floor setup
  showMarkersForFloor(1);
  showFloorOverlay(1);

  // Events
  document.getElementById("floor-select").addEventListener("change", (e) => {
    const floor = parseInt(e.target.value);
    showMarkersForFloor(floor);
    showFloorOverlay(floor);
  });

  document.getElementById("search-input").addEventListener("input", handleSearch);
  document.getElementById("route-btn").addEventListener("click", drawRoute);

  enableUserGPS();
  makeModalMovable();
}

// Populate dropdowns for route selection
function populateRouteDropdowns() {
  const startSel = document.getElementById("start-select");
  const endSel = document.getElementById("end-select");

  facilities.forEach(f => {
    const opt1 = document.createElement("option");
    const opt2 = document.createElement("option");
    opt1.value = opt2.value = f.name;
    opt1.textContent = opt2.textContent = `${f.name} (F${f.floor})`;
    startSel.appendChild(opt1);
    endSel.appendChild(opt2);
  });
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

// Show floor overlay
function showFloorOverlay(floor) {
  if (currentOverlay) currentOverlay.setMap(null);

  const imageUrl = `images/floor${floor}.png`;
  currentOverlay = new google.maps.GroundOverlay(imageUrl, overlayBounds, { opacity: 0.65 });
  currentOverlay.setMap(map);
}

// Search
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

// Draw route between two facilities
function drawRoute() {
  const startName = document.getElementById("start-select").value;
  const endName = document.getElementById("end-select").value;
  const infoDiv = document.getElementById("route-info");

  const start = facilities.find(f => f.name === startName);
  const end = facilities.find(f => f.name === endName);

  if (!start || !end) {
    infoDiv.textContent = "Please select valid facilities.";
    return;
  }

  // Remove old line
  if (routeLine) routeLine.setMap(null);

  const path = [
    { lat: start.lat, lng: start.lng },
    { lat: end.lat, lng: end.lng },
  ];

  // Create empty polyline first (will be animated)
  routeLine = new google.maps.Polyline({
    path: [],
    geodesic: true,
    strokeColor: "#FF0000",
    strokeOpacity: 1.0,
    strokeWeight: 4,
    map: map,
  });

  // Optional moving marker (dot)
  const movingMarker = new google.maps.Marker({
    position: path[0],
    map,
    icon: {
      path: google.maps.SymbolPath.CIRCLE,
      scale: 6,
      fillColor: "#0000ff",
      fillOpacity: 1,
      strokeColor: "#fff",
      strokeWeight: 2,
    },
  });

  // Zoom & fit map
  const bounds = new google.maps.LatLngBounds();
  path.forEach(p => bounds.extend(p));
  map.fitBounds(bounds);

  // Compute distance
  const dist = haversine(start.lat, start.lng, end.lat, end.lng);
  infoDiv.textContent = `Distance: ${dist.toFixed(2)} meters`;

  // Animation setup
  const steps = 100; // how smooth the animation is
  let step = 0;
  const latStep = (end.lat - start.lat) / steps;
  const lngStep = (end.lng - start.lng) / steps;

  const animation = setInterval(() => {
    if (step > steps) {
      clearInterval(animation);
      return;
    }

    const nextLat = start.lat + latStep * step;
    const nextLng = start.lng + lngStep * step;

    const pathSoFar = routeLine.getPath();
    pathSoFar.push(new google.maps.LatLng(nextLat, nextLng));
    movingMarker.setPosition({ lat: nextLat, lng: nextLng });

    step++;
  }, 20); // speed (ms between steps)
}

// Distance formula
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (x) => x * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon/2)**2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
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

document.getElementById("clear-btn").addEventListener("click", () => {
  if (routeLine) routeLine.setMap(null);
});

