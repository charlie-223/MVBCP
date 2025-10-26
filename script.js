let map;
let markers = [];
let facilities = [];
let currentOverlay = null;
let routeLine = null;
let previewMarker = null; // for hover preview

const campusCenter = { lat: 14.7266600088432, lng: 121.0367619757432 };
const zoom = 20;
const mapyypeid = "roadmap";

const overlayBounds = {
  north: 14.72717,
  south: 14.72611,
  east: 121.03724,
  west: 121.03624,
};

async function initMap() {
  map = new google.maps.Map(document.getElementById("map"), {
    center: campusCenter,
    zoom: zoom,
    mapTypeId: mapyypeid,
  });

  const res = await fetch("data/facilities.json");
  facilities = await res.json();

  populateRouteDropdowns();
  showMarkersForFloor(1);
  showFloorOverlay(1);

  document.getElementById("floor-select").addEventListener("change", (e) => {
    const floor = parseInt(e.target.value);
    showMarkersForFloor(floor);
    showFloorOverlay(floor);
  });

  document.getElementById("search-input").addEventListener("input", handleSearch);
  document.getElementById("route-btn").addEventListener("click", drawRoute);
  document.getElementById("clear-btn").addEventListener("click", clearRoute);
  document.getElementById("close-panel").addEventListener("click", () => {
    document.getElementById("route-panel").classList.remove("open");
  });

  enableUserGPS();
  makeModalMovable();
}

/* --------------------------
   INITIALIZATION HELPERS
--------------------------- */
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

function showMarkersForFloor(floor) {
  clearMarkers();
  facilities.filter(f => f.floor === floor).forEach(fac => {
    const marker = new google.maps.Marker({
      position: { lat: fac.lat, lng: fac.lng },
      map,
      title: `${fac.name} (Floor ${fac.floor})`,
    });
    markers.push(marker);
  });
}

function showFloorOverlay(floor) {
  if (currentOverlay) currentOverlay.setMap(null);
  const imageUrl = `images/floor${floor}.png`;
  currentOverlay = new google.maps.GroundOverlay(imageUrl, overlayBounds, { opacity: 0.65 });
  currentOverlay.setMap(map);
}

/* --------------------------
   SEARCH HANDLER
--------------------------- */
function handleSearch(e) {
  const term = e.target.value.toLowerCase();
  const resultsDiv = document.getElementById("search-results");
  resultsDiv.innerHTML = "";

  if (!term) return;

  const matches = facilities.filter(f => f.name.toLowerCase().includes(term));

  if (matches.length === 0) {
    resultsDiv.innerHTML = `<div style="padding:8px;color:#888;">No results found.</div>`;
    return;
  }

  // Group by floor
  const groupedByFloor = {};
  matches.forEach(m => {
    if (!groupedByFloor[m.floor]) groupedByFloor[m.floor] = [];
    groupedByFloor[m.floor].push(m);
  });

  Object.keys(groupedByFloor)
    .sort((a, b) => a - b)
    .forEach(floor => {
      const floorHeader = document.createElement("div");
      floorHeader.classList.add("floor-header");
      floorHeader.innerHTML = `▶ Floor ${floor}`;
      floorHeader.style.fontWeight = "bold";
      floorHeader.style.background = "#dce4f7";
      floorHeader.style.padding = "6px 10px";
      floorHeader.style.cursor = "pointer";
      floorHeader.style.borderBottom = "1px solid #ccc";

      const floorContent = document.createElement("div");
      floorContent.style.display = "none";
      floorContent.style.paddingBottom = "5px";

      floorHeader.addEventListener("click", () => {
        const isVisible = floorContent.style.display === "block";
        floorContent.style.display = isVisible ? "none" : "block";
        floorHeader.innerHTML = `${isVisible ? "▶" : "▼"} Floor ${floor}`;
      });

      resultsDiv.appendChild(floorHeader);
      resultsDiv.appendChild(floorContent);

      const rooms = [];
      const facilitiesList = [];

      groupedByFloor[floor].forEach(item => {
        if (/^\d+$/.test(item.name.trim())) rooms.push(item);
        else facilitiesList.push(item);
      });

      if (facilitiesList.length > 0) {
        const facHeader = document.createElement("div");
        facHeader.textContent = "Facilities:";
        facHeader.style.fontWeight = "600";
        facHeader.style.padding = "4px 14px";
        floorContent.appendChild(facHeader);

        facilitiesList.forEach(m => {
          const item = document.createElement("div");
          item.textContent = `• ${m.name}`;
          item.style.paddingLeft = "24px";
          item.onmouseenter = () => showPreviewMarker(m);
          item.onmouseleave = clearPreviewMarker;
          item.onclick = () => selectResult(m);
          floorContent.appendChild(item);
        });
      }

      if (rooms.length > 0) {
        const roomHeader = document.createElement("div");
        roomHeader.textContent = "Rooms:";
        roomHeader.style.fontWeight = "600";
        roomHeader.style.padding = "4px 14px";
        floorContent.appendChild(roomHeader);

        rooms.forEach(m => {
          const item = document.createElement("div");
          item.textContent = `• Room ${m.name}`;
          item.style.paddingLeft = "24px";
          item.onmouseenter = () => showPreviewMarker(m);
          item.onmouseleave = clearPreviewMarker;
          item.onclick = () => selectResult(m);
          floorContent.appendChild(item);
        });
      }
    });
}

/* --------------------------
   HOVER PREVIEW MARKER
--------------------------- */
function showPreviewMarker(m) {
  if (previewMarker) previewMarker.setMap(null);
  document.getElementById("floor-select").value = m.floor;
  showMarkersForFloor(m.floor);
  showFloorOverlay(m.floor);

  previewMarker = new google.maps.Marker({
    position: { lat: m.lat, lng: m.lng },
    map,
    icon: {
      path: google.maps.SymbolPath.CIRCLE,
      scale: 8,
      fillColor: "#ff6666",
      fillOpacity: 0.8,
      strokeColor: "#fff",
      strokeWeight: 2,
    },
  });
}

function clearPreviewMarker() {
  if (previewMarker) {
    previewMarker.setMap(null);
    previewMarker = null;
  }
}

/* --------------------------
   SELECT SEARCH RESULT
--------------------------- */
function selectResult(m) {
  clearPreviewMarker();
  document.getElementById("floor-select").value = m.floor;
  showMarkersForFloor(m.floor);
  showFloorOverlay(m.floor);
  map.panTo({ lat: m.lat, lng: m.lng });
  map.setZoom(20);

  const highlightMarker = new google.maps.Marker({
    position: { lat: m.lat, lng: m.lng },
    map,
    animation: google.maps.Animation.BOUNCE,
    icon: {
      path: google.maps.SymbolPath.CIRCLE,
      scale: 10,
      fillColor: "#ff0000",
      fillOpacity: 0.9,
      strokeColor: "#fff",
      strokeWeight: 2,
    },
  });

  setTimeout(() => {
    highlightMarker.setAnimation(null);
    highlightMarker.setMap(null);
  }, 2000);

  document.getElementById("search-results").innerHTML = "";
  document.getElementById("search-input").value = m.name;
}

/* --------------------------
   ROUTING SYSTEM (AUTO NEAREST)
--------------------------- */
function getFloorPath(startFacility, endFacility) {
  const path = [
    { lat: startFacility.lat, lng: startFacility.lng },
    { lat: endFacility.lat, lng: endFacility.lng }
  ];

  let totalDistance = 0;
  for (let i = 0; i < path.length - 1; i++) {
    totalDistance += haversine(path[i].lat, path[i].lng, path[i + 1].lat, path[i + 1].lng);
  }
  return { path, distance: totalDistance };
}

function drawRoute() {
  const startName = document.getElementById("start-select").value;
  const endName = document.getElementById("end-select").value;
  const infoDiv = document.getElementById("route-info");

  infoDiv.style.display = 'none';
  infoDiv.textContent = '';

  const start = facilities.find(f => f.name === startName);
  const end = facilities.find(f => f.name === endName);

  if (!start || !end) {
    infoDiv.textContent = "Please select valid facilities.";
    infoDiv.style.display = 'block';
    return;
  }

  if (routeLine) routeLine.setMap(null);

  const routeSteps = [];
  let totalDistance = 0;

  // Same floor → direct route
  if (start.floor === end.floor) {
    const { path, distance } = getFloorPath(start, end);
    totalDistance += distance;
    routeSteps.push({ icon: "🧍", text: `Start at ${start.name}` });
    routeSteps.push({ icon: "➡️", text: `Walk directly to ${end.name}` });
    routeSteps.push({ icon: "🏛️", text: `Arrive at destination.` });
    animateSegment(path, "#FF0000", () => showRoutePanel(routeSteps, totalDistance));
    return;
  }

  // Multi-floor route
  const connectors = facilities.filter(f => f.type === "stair" || f.type === "elevator");

  const findNearestConnector = (facility) => {
    let nearest = null;
    let minDistance = Infinity;
    connectors
      .filter(c => c.floor === facility.floor)
      .forEach(connector => {
        const dist = haversine(facility.lat, facility.lng, connector.lat, connector.lng);
        if (dist < minDistance) {
          minDistance = dist;
          nearest = connector;
        }
      });
    return nearest;
  };

  const startConnector = findNearestConnector(start);
  const endConnector = findNearestConnector(end);

  if (!startConnector || !endConnector) {
    infoDiv.textContent = "No stairs or elevators available for routing.";
    infoDiv.style.display = 'block';
    return;
  }

  const { path: toStair, distance: dist1 } = getFloorPath(start, startConnector);
  totalDistance += dist1;
  routeSteps.push({ icon: "🧍", text: `Start at ${start.name} (Floor ${start.floor})` });
  routeSteps.push({ icon: "➡️", text: `Walk to nearest ${startConnector.name}` });

  animateSegment(toStair, "#FF0000", () => {
    showFloorChangePopup(startConnector.name, end.floor, () => {
      document.getElementById("floor-select").value = end.floor;
      showFloorOverlay(end.floor);
      showMarkersForFloor(end.floor);
      map.panTo({ lat: endConnector.lat, lng: endConnector.lng });

      routeSteps.push({ icon: "🛗", text: `Take ${startConnector.name} to Floor ${end.floor}` });

      const { path: toEnd, distance: dist2 } = getFloorPath(endConnector, end);
      totalDistance += dist2;
      routeSteps.push({ icon: "➡️", text: `Proceed to ${end.name}` });

      animateSegment(toEnd, "#0000FF", () => {
        routeSteps.push({ icon: "🏛️", text: `Arrive at ${end.name}` });
        showRoutePanel(routeSteps, totalDistance);
      });
    });
  });
}

/* --------------------------
   ROUTE HELPERS
--------------------------- */
function showFloorChangePopup(connectorName, newFloor, onContinue) {
  const popup = document.getElementById("floor-popup");
  document.getElementById("popup-text").textContent = `Take ${connectorName} to Floor ${newFloor}`;
  document.getElementById("popup-btn").onclick = () => {
    popup.style.display = 'none';
    onContinue();
  };
  popup.style.display = 'block';
}

function showRoutePanel(steps, totalDistance) {
  const panel = document.getElementById("route-panel");
  const ul = document.getElementById("route-steps");
  const summary = document.getElementById("route-summary");
  ul.innerHTML = "";
  panel.classList.add("open");

  steps.forEach(step => {
    const li = document.createElement("li");
    li.innerHTML = `<span class="icon">${step.icon}</span> ${step.text}`;
    ul.appendChild(li);
  });

  const meters = totalDistance.toFixed(1);
  const minutes = (totalDistance / 1.4 / 60).toFixed(1);
  summary.textContent = `Total: ${meters} m (~${minutes} min walk)`;
}

function clearRoute() {
  if (routeLine) routeLine.setMap(null);
  document.getElementById("route-panel").classList.remove("open");
  document.getElementById("route-steps").innerHTML = "";
  document.getElementById("route-summary").innerHTML = "";
  document.getElementById("route-info").style.display = 'none';
  document.getElementById("floor-popup").style.display = 'none';
}

function animateSegment(path, color, onFinish) {
  if (routeLine) routeLine.setMap(null);
  routeLine = new google.maps.Polyline({
    path: [],
    geodesic: true,
    strokeColor: color,
    strokeOpacity: 1.0,
    strokeWeight: 4,
    map,
  });

  const movingMarker = new google.maps.Marker({
    position: path[0],
    map,
    icon: {
      path: google.maps.SymbolPath.CIRCLE,
      scale: 6,
      fillColor: color === "#FF0000" ? "#FF0000" : "#0000ff",
      fillOpacity: 1,
      strokeColor: "#fff",
      strokeWeight: 2,
    },
  });

  let segmentIndex = 0;
  let segmentStep = 0;
  const segmentSteps = 100;

  function nextSegment() {
    if (segmentIndex >= path.length - 1) {
      clearInterval(animation);
      movingMarker.setMap(null);
      if (onFinish) onFinish();
      return;
    }

    const start = path[segmentIndex];
    const end = path[segmentIndex + 1];
    const latStep = (end.lat - start.lat) / segmentSteps;
    const lngStep = (end.lng - start.lng) / segmentSteps;
    segmentStep = 0;

    const segmentAnimation = () => {
      if (segmentStep > segmentSteps) {
        segmentIndex++;
        nextSegment();
        return;
      }
      const nextLat = start.lat + latStep * segmentStep;
      const nextLng = start.lng + lngStep * segmentStep;
      routeLine.getPath().push(new google.maps.LatLng(nextLat, nextLng));
      movingMarker.setPosition({ lat: nextLat, lng: nextLng });
      segmentStep++;
    };

    animation = setInterval(segmentAnimation, 20);
  }

  let animation;
  nextSegment();
}

/* --------------------------
   UTILITIES
--------------------------- */
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (x) => x * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function clearMarkers() {
  markers.forEach(m => m.setMap(null));
  markers = [];
}

function enableUserGPS() {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(pos => {
      const userLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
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

function makeModalMovable() {
  const modal = document.getElementById("search-modal");
  let offsetX, offsetY, isDragging = false;

  modal.addEventListener("mousedown", (e) => {
    if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'SELECT' && e.target.tagName !== 'BUTTON' && e.target.closest('#search-results') === null) {
      isDragging = true;
      offsetX = e.clientX - modal.offsetLeft;
      offsetY = e.clientY - modal.offsetTop;
      modal.style.cursor = 'grabbing';
    }
  });

  document.addEventListener("mousemove", (e) => {
    if (isDragging) {
      modal.style.left = `${e.clientX - offsetX}px`;
      modal.style.top = `${e.clientY - offsetY}px`;
    }
  });

  document.addEventListener("mouseup", () => {
    isDragging = false;
    modal.style.cursor = 'grab';
  });
}
