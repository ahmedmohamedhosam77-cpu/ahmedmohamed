const API_BASE = '/api';
let authToken = localStorage.getItem('access_token');
let currentStudent = null;
let studentLocation = null;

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
    const popup = document.getElementById('messagePopup');
    const messageText = document.getElementById('messageText');
    const messageIcon = document.getElementById('messageIcon');
    messageText.textContent = message;
    messageIcon.innerHTML = isError ? '<i class="fas fa-exclamation-circle"></i>' : '<i class="fas fa-check-circle"></i>';
    messageIcon.style.color = isError ? '#ff4757' : '#00b894';
    popup.classList.remove('hidden');
    setTimeout(() => { popup.classList.add('hidden'); }, 3000);
}

function getLocation() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) { reject(new Error('Geolocation not supported')); return; }
        const statusEl = document.getElementById('locationStatus');
        statusEl.innerHTML = '<i class="fas fa-sync-alt fa-spin"></i> Getting location...';
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                studentLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                statusEl.innerHTML = `<i class="fas fa-check-circle"></i> Location: ${studentLocation.lat.toFixed(6)}, ${studentLocation.lng.toFixed(6)}`;
                resolve(studentLocation);
            },
            (err) => {
                statusEl.innerHTML = '<i class="fas fa-exclamation-triangle"></i> Could not get location. Please enable GPS.';
                reject(err);
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    });
}

async function loadStudentProfile() {
    try {
        const data = await apiCall('/student/profile');
        currentStudent = data.student;
        document.getElementById('studentName').textContent = currentStudent.name || 'Not set';
        document.getElementById('studentIdDisplay').textContent = currentStudent.id;
        document.getElementById('studentGroup').textContent = currentStudent.group;
        await loadAttendanceHistory();
    } catch (error) { console.error('Error loading profile:', error); showMessage('Error loading profile', true); }
}

async function loadAttendanceHistory() {
    try {
        const data = await apiCall('/student/attendance');
        const historyDiv = document.getElementById('historyList');
        if (data.attendance.length === 0) { historyDiv.innerHTML = '<p class="no-history">No attendance records yet</p>'; return; }
        historyDiv.innerHTML = '';
        data.attendance.slice(0, 5).forEach(record => {
            const div = document.createElement('div');
            div.className = 'history-item';
            div.innerHTML = `<span class="history-lecture">${record.lecture_name || 'Lecture'}</span><span class="history-status ${record.is_late ? 'late' : 'present'}">${record.status}</span><span class="history-date">${new Date(record.time).toLocaleString()}</span>`;
            historyDiv.appendChild(div);
        });
    } catch (error) { console.error('Error loading history:', error); }
}

async function submitAttendance(lectureCode) {
    if (!studentLocation) { await getLocation(); }
    const submitBtn = document.getElementById('submitBtn');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Submitting...';
    try {
        const data = await apiCall('/student/attendance', {
            method: 'POST',
            body: JSON.stringify({ lecture_code: parseInt(lectureCode), location: studentLocation, name: currentStudent?.name || null })
        });
        showMessage(`✓ ${data.message} - Status: ${data.status}`);
        await loadAttendanceHistory();
        document.getElementById('lectureCode').value = '';
    } catch (error) { showMessage(error.message, true); }
    finally { submitBtn.disabled = false; submitBtn.innerHTML = '<i class="fas fa-paper-plane"></i> Submit Attendance'; }
}

async function checkAuth() {
    if (!authToken) { window.location.href = '/'; return false; }
    try {
        const data = await apiCall('/auth/me');
        if (data.type !== 'student') { window.location.href = '/'; return false; }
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
        localStorage.removeItem('currentStudent');
        window.location.href = '/';
    });
    
    const isValid = await checkAuth();
    if (!isValid) return;
    
    await loadStudentProfile();
    getLocation();
    
    document.getElementById('attendanceForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const lectureCode = document.getElementById('lectureCode').value.trim();
        if (!lectureCode) { showMessage('Please enter lecture code', true); return; }
        if (!/^\d{6}$/.test(lectureCode)) { showMessage('Lecture code must be 6 digits', true); return; }
        await submitAttendance(lectureCode);
    });
    
    document.getElementById('closeMsg').addEventListener('click', () => {
        document.getElementById('messagePopup').classList.add('hidden');
    });
});