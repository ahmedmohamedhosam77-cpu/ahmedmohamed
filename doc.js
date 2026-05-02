const API_BASE = '/api';
let authToken = localStorage.getItem('access_token');
let doctorLocation = null;
let activeLecture = null;
let countdownInterval = null;

async function apiCall(endpoint, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...options.headers };
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    const response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    const data = await response.json();
    if (!response.ok) {
        if (response.status === 401) { localStorage.removeItem('access_token'); window.location.href = '/'; }
        throw new Error(data.error || 'Something went wrong');
    }
    return data;
}

function showMessage(message, isError = false) {
    const msgDiv = document.getElementById('message');
    msgDiv.textContent = message;
    msgDiv.className = isError ? 'error' : 'success';
    msgDiv.style.display = 'block';
    setTimeout(() => { msgDiv.style.display = 'none'; }, 5000);
}

function getLocation() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) { reject(new Error('Geolocation not supported')); return; }
        const statusEl = document.getElementById('locationStatus');
        statusEl.innerHTML = '<i class="fas fa-sync-alt fa-spin"></i> Getting location...';
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                doctorLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                statusEl.innerHTML = `<i class="fas fa-check-circle"></i> Location: ${doctorLocation.lat.toFixed(6)}, ${doctorLocation.lng.toFixed(6)}`;
                resolve(doctorLocation);
            },
            (err) => {
                statusEl.innerHTML = '<i class="fas fa-exclamation-triangle"></i> Could not get location. Please enable GPS.';
                reject(err);
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    });
}

async function loadDoctorProfile() {
    try {
        const data = await apiCall('/auth/me');
        document.getElementById('doctorName').textContent = data.user.name;
    } catch (error) { console.error('Error loading profile:', error); }
}

async function checkActiveLecture() {
    try {
        const data = await apiCall('/doctor/lectures/active');
        if (data.lecture) {
            activeLecture = data.lecture;
            showActiveLectureUI();
        } else {
            activeLecture = null;
            hideActiveLectureUI();
        }
    } catch (error) { console.error('Error checking active lecture:', error); }
}

function showActiveLectureUI() {
    document.getElementById('lectureName').disabled = true;
    document.getElementById('hours').disabled = true;
    document.getElementById('minutes').disabled = true;
    document.getElementById('startLectureBtn').style.display = 'none';
    document.getElementById('endLectureBtn').style.display = 'block';
    document.getElementById('activeLectureInfo').style.display = 'block';
    document.getElementById('lectureName').value = activeLecture.name;
    document.getElementById('lectureCode').value = activeLecture.code;
    document.getElementById('hours').value = activeLecture.duration.hours;
    document.getElementById('minutes').value = activeLecture.duration.minutes;
    startCountdown();
}

function hideActiveLectureUI() {
    document.getElementById('lectureName').disabled = false;
    document.getElementById('hours').disabled = false;
    document.getElementById('minutes').disabled = false;
    document.getElementById('startLectureBtn').style.display = 'block';
    document.getElementById('endLectureBtn').style.display = 'none';
    document.getElementById('activeLectureInfo').style.display = 'none';
    document.getElementById('lectureName').value = '';
    document.getElementById('lectureCode').value = '';
    document.getElementById('hours').value = '';
    document.getElementById('minutes').value = '';
    if (countdownInterval) { clearInterval(countdownInterval); countdownInterval = null; }
}

function startCountdown() {
    if (!activeLecture) return;
    const endTime = new Date(activeLecture.end_time);
    function updateCountdown() {
        const now = new Date();
        const remaining = endTime - now;
        if (remaining <= 0) {
            document.getElementById('countdown').innerHTML = '<i class="fas fa-check-circle"></i> Lecture ended';
            if (countdownInterval) clearInterval(countdownInterval);
            return;
        }
        const hours = Math.floor(remaining / (1000 * 60 * 60));
        const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((remaining % (1000 * 60)) / 1000);
        if (hours > 0) {
            document.getElementById('countdown').innerHTML = `<i class="fas fa-clock"></i> ${hours}h ${minutes}m ${seconds}s remaining`;
        } else {
            document.getElementById('countdown').innerHTML = `<i class="fas fa-clock"></i> ${minutes}m ${seconds}s remaining`;
        }
    }
    updateCountdown();
    countdownInterval = setInterval(updateCountdown, 1000);
}

async function createLecture() {
    const name = document.getElementById('lectureName').value.trim();
    const hours = parseInt(document.getElementById('hours').value) || 0;
    const minutes = parseInt(document.getElementById('minutes').value) || 0;
    if (!name) { showMessage('Please enter lecture name', true); return; }
    if (hours === 0 && minutes === 0) { showMessage('Please set lecture duration', true); return; }
    if (!doctorLocation) { showMessage('Getting location... please wait', true); await getLocation(); }
    const startBtn = document.getElementById('startLectureBtn');
    startBtn.disabled = true;
    startBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating...';
    try {
        const data = await apiCall('/doctor/lectures', {
            method: 'POST',
            body: JSON.stringify({ name, duration: { hours, minutes }, location: doctorLocation })
        });
        activeLecture = data.lecture;
        document.getElementById('lectureCode').value = activeLecture.code;
        document.getElementById('popupCode').textContent = activeLecture.code;
        document.getElementById('popup').classList.remove('hidden');
        showMessage('Lecture created successfully!');
        showActiveLectureUI();
    } catch (error) { showMessage(error.message, true); }
    finally { startBtn.disabled = false; startBtn.innerHTML = '<i class="fas fa-play-circle"></i> Start Lecture'; }
}

async function endLecture() {
    if (!activeLecture) return;
    try {
        await apiCall(`/doctor/lectures/${activeLecture.id}/end`, { method: 'POST' });
        showMessage('Lecture ended successfully');
        activeLecture = null;
        hideActiveLectureUI();
        await checkActiveLecture();
    } catch (error) { showMessage(error.message, true); }
}

async function checkAuth() {
    if (!authToken) { window.location.href = '/'; return false; }
    try {
        const data = await apiCall('/auth/me');
        if (data.type !== 'doctor') { window.location.href = '/'; return false; }
        return true;
    } catch (error) { window.location.href = '/'; return false; }
}

document.addEventListener('DOMContentLoaded', async () => {
    const themeToggle = document.getElementById('themeToggle');
    if (localStorage.getItem('darkMode') === 'true') {
        document.body.classList.add('dark-mode');
        themeToggle.innerHTML = '<i class="fas fa-sun"></i>';
    }
    themeToggle.addEventListener('click', () => {
        document.body.classList.toggle('dark-mode');
        const isDark = document.body.classList.contains('dark-mode');
        localStorage.setItem('darkMode', isDark);
        themeToggle.innerHTML = isDark ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
    });
    
    document.getElementById('logoutBtn').addEventListener('click', () => {
        localStorage.removeItem('access_token');
        localStorage.removeItem('currentDoctor');
        window.location.href = '/';
    });
    
    const isValid = await checkAuth();
    if (!isValid) return;
    
    await loadDoctorProfile();
    getLocation();
    await checkActiveLecture();
    
    document.getElementById('doctorForm').addEventListener('submit', async (e) => { e.preventDefault(); await createLecture(); });
    document.getElementById('endLectureBtn').addEventListener('click', async () => { await endLecture(); });
    document.getElementById('closePopup').addEventListener('click', () => { document.getElementById('popup').classList.add('hidden'); });
});