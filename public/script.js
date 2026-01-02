const API_URL = '/api/locations';

const map = L.map('map', {
  center: [33.656106, 35.977878],
  zoom: 18,
  zoomControl: true
});

L.tileLayer('https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
  attribution: 'Tiles © Esri'
}).addTo(map);

const colorMap = {
  red: '#FF0000',
  green: '#0EF90E',
  blue: '#007BFF',
  yellow: '#FFD700',
  orange: '#FF8800',
  purple: '#A020F0',
  pink: '#FF69B4'
};

function createCircleMarker(latlng, color) {
  const markerColor = colorMap[color] || 'black';
  return L.circleMarker(latlng, {
    radius: 3,
    color: markerColor,
    fillColor: markerColor,
    fillOpacity: 1,
    weight: 1
  }).addTo(map);
}

let selectedLatLng = null;
let selectedColor = null;
const colorPicker = document.getElementById('colorPicker');
const colorCircles = document.querySelectorAll('.color-circle');
const noteInput = document.getElementById('noteInput');
let markers = {};

let colorCounts = {
  red: 0,
  green: 0,
  blue: 0,
  yellow: 0,
  orange: 0,
  purple: 0,
  pink: 0
};

const countElements = {
  red: document.getElementById('redCount'),
  green: document.getElementById('greenCount'),
  blue: document.getElementById('blueCount'),
  yellow: document.getElementById('yellowCount'),
  orange: document.getElementById('orangeCount'),
  purple: document.getElementById('purpleCount'),
  pink: document.getElementById('pinkCount')
};

function updateCountersDisplay() {
  for (let color in colorCounts) {
    countElements[color].textContent = colorCounts[color];
  }
}

function loadLocations() {
  // إزالة جميع العلامات القديمة من الخريطة
  for (let id in markers) {
    map.removeLayer(markers[id]);
  }
  markers = {};
  
  // إعادة تعيين العدادات
  for (let color in colorCounts) {
    colorCounts[color] = 0;
  }

  fetch(API_URL)
    .then(res => res.json())
    .then(data => {
      const seenCoords = new Set(); // لتخزين الإحداثيات الفريدة
      
      data.forEach(loc => {
        const coordKey = `${loc.Latitude.toFixed(6)}_${loc.Longitude.toFixed(6)}`;
        if (seenCoords.has(coordKey)) return; // إذا النقطة موجودة بالفعل، تجاهلها
        seenCoords.add(coordKey);

        const marker = createCircleMarker([loc.Latitude, loc.Longitude], loc.Color);
        marker._id = loc._id;
        marker.note = loc.Note;
        marker.savedColor = loc.Color;  
        bindMarkerPopup(marker, loc.Color, loc.Note);
        markers[loc._id] = marker;

        if (colorCounts.hasOwnProperty(loc.Color)) {
          colorCounts[loc.Color]++;
        }
      });

      updateCountersDisplay();
    })
    .catch(() => alert("فشل تحميل النقاط من الخادم."));
}

map.on('click', e => {
  selectedLatLng = e.latlng;
  selectedColor = null;
  noteInput.value = '';
  document.querySelectorAll('.color-circle').forEach(c => c.classList.remove('selected'));
  colorPicker.style.display = 'flex';
});

colorCircles.forEach(circle => {
  circle.addEventListener('click', () => {
    selectedColor = circle.dataset.color;
    document.querySelectorAll('.color-circle').forEach(c => c.classList.remove('selected'));
    circle.classList.add('selected');
  });
});

document.getElementById('savePoint').addEventListener('click', () => {
  if (!selectedLatLng) return;
  if (!selectedColor) {
    alert("رجاءً اختر لونًا أولا");
    return;
  }

  const noteText = noteInput.value.trim();

  fetch(API_URL, {
    method: 'POST',
    body: JSON.stringify({
      Latitude: selectedLatLng.lat,
      Longitude: selectedLatLng.lng,
      Color: selectedColor,
      Note: noteText
    }),
    headers: { 'Content-Type': 'application/json' }
  })
  .then(res => res.json())
  .then(data => {
    if (data._id) {
      const marker = createCircleMarker([selectedLatLng.lat, selectedLatLng.lng], selectedColor);
      marker._id = data._id;
      marker.note = noteText;
      marker.savedColor = selectedColor;
      bindMarkerPopup(marker, selectedColor, noteText);
      markers[data._id] = marker;

      // تحديث العد مع التأكد من عدم تكرار نفس الإحداثيات
      const coordKey = `${selectedLatLng.lat.toFixed(6)}_${selectedLatLng.lng.toFixed(6)}`;
      let duplicate = false;
      for (let id in markers) {
        const m = markers[id];
        const key = `${m.getLatLng().lat.toFixed(6)}_${m.getLatLng().lng.toFixed(6)}`;
        if (key === coordKey && id !== data._id) {
          duplicate = true;
          break;
        }
      }
      if (!duplicate && colorCounts.hasOwnProperty(selectedColor)) {
        colorCounts[selectedColor]++;
        updateCountersDisplay();
      }

      selectedLatLng = null;
      colorPicker.style.display = 'none';
    } else {
      alert("حدث خطأ أثناء الإضافة.");
    }
  })
  .catch(() => alert("فشل الاتصال بالخادم."));
});

document.getElementById('cancelPoint').addEventListener('click', () => {
  selectedLatLng = null;
  selectedColor = null;
  noteInput.value = '';
  document.querySelectorAll('.color-circle').forEach(c => c.classList.remove('selected'));
  colorPicker.style.display = 'none';
});

function bindMarkerPopup(marker, currentColor, noteText = '') {
  const noteDisplay = noteText
    ? `<p style="margin-bottom:5px;">📝 <strong>الملاحظة:</strong> ${noteText}</p>`
    : '<p style="margin-bottom:5px;">📝 لا يوجد ملاحظة</p>';

  let colorButtons = '';
  Object.keys(colorMap).forEach(color => {
    if (color !== currentColor) {
      colorButtons += `
        <button onclick="changeColor('${marker._id}', '${color}')" style="
          margin-bottom:5px; 
          background:${colorMap[color]}; 
          color:#fff; 
          border:none; 
          padding:5px 10px; 
          border-radius:4px; 
          cursor:pointer;">
          تغيير إلى ${color}
        </button><br>
      `;
    }
  });

  marker.bindPopup(`
    ${noteDisplay}
    ${colorButtons}
    <button onclick="deleteMarker('${marker._id}')" style="
      background:#dc3545; 
      color:white; 
      border:none; 
      padding:5px 10px; 
      border-radius:4px; 
      cursor:pointer;">
      حذف النقطة
    </button>
  `);
}

window.changeColor = (id, newColor) => {
  const marker = markers[id];
  if (!marker) return;

  const oldColor = marker.savedColor;
  const note = marker.note || '';

  fetch(API_URL, {
    method: 'PUT',
    body: JSON.stringify({
      id: id,
      Color: newColor,
      Note: note
    }),
    headers: { 'Content-Type': 'application/json' }
  })
  .then(res => res.json())
  .then(() => {
    marker.setStyle({
      color: colorMap[newColor] || 'black',
      fillColor: colorMap[newColor] || 'black'
    });

    if (colorCounts.hasOwnProperty(oldColor)) colorCounts[oldColor]--;
    if (colorCounts.hasOwnProperty(newColor)) colorCounts[newColor]++;
    updateCountersDisplay();

    marker.savedColor = newColor;
    bindMarkerPopup(marker, newColor, note);
    marker.closePopup();
  })
  .catch(() => alert("فشل تغيير اللون."));
};

window.deleteMarker = (id) => {
  if (!confirm('هل أنت متأكد من حذف هذه النقطة؟')) return;

  const marker = markers[id];
  if (!marker) return;

  const deletedColor = marker.savedColor;

  fetch(API_URL, {
    method: 'DELETE',
    body: JSON.stringify({ id }),
    headers: { 'Content-Type': 'application/json' }
  })
  .then(res => res.json())
  .then(() => {
    map.removeLayer(marker);
    delete markers[id];

    if (colorCounts.hasOwnProperty(deletedColor)) {
      colorCounts[deletedColor]--;
      updateCountersDisplay();
    }
  })
  .catch(() => alert("فشل حذف النقطة."));
};

// تحميل النقاط عند بداية التشغيل
loadLocations();
