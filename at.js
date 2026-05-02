const API_BASE = '/api';
let authToken = localStorage.getItem('access_token');
let allRecords = [];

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

function getQueryParam(param) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(param);
}

async function loadAttendance() {
    const lectureId = getQueryParam('lecture_id');
    if (!lectureId) {
        document.getElementById('noDataMessage').style.display = 'block';
        document.getElementById('lectureInfo').style.display = 'none';
        return;
    }
    try {
        const data = await apiCall(`/attendance/lecture/${lectureId}`);
        allRecords = data.attendance;
        document.getElementById('lectureName').textContent = data.lecture.name;
        document.getElementById('lectureCode').textContent = data.lecture.code;
        document.getElementById('lectureInfo').style.display = 'block';
        if (allRecords.length === 0) {
            document.getElementById('noDataMessage').style.display = 'block';
            document.getElementById('totalCount').textContent = '0';
        } else {
            document.getElementById('noDataMessage').style.display = 'none';
            document.getElementById('totalCount').textContent = allRecords.length;
            displayRecords(allRecords);
        }
    } catch (error) {
        console.error('Error loading attendance:', error);
        document.getElementById('noDataMessage').style.display = 'block';
    }
}

function displayRecords(records) {
    const tbody = document.getElementById('tableBody');
    tbody.innerHTML = '';
    if (records.length === 0) return;
    records.forEach(record => {
        const tr = document.createElement('tr');
        const recordTime = new Date(record.time);
        const statusClass = record.is_late ? 'status-late' : 'status-present';
        tr.innerHTML = `<td>${record.student_name || '-'}</td><td>${record.student_id}</td><td>${recordTime.toLocaleString()}</td><td>${record.student_group || '-'}</td><td><span class="status-badge ${statusClass}">${record.status}</span></td>`;
        tbody.appendChild(tr);
    });
    document.getElementById('visibleCount').textContent = records.length;
}

function searchRecords() {
    const searchTerm = document.getElementById('searchInput').value.trim().toLowerCase();
    const clearBtn = document.getElementById('clearSearch');
    if (searchTerm === "") {
        displayRecords(allRecords);
        clearBtn.style.display = 'none';
        return;
    }
    clearBtn.style.display = 'flex';
    const filtered = allRecords.filter(record => {
        return (record.student_name && record.student_name.toLowerCase().includes(searchTerm)) ||
               (record.student_id && record.student_id.toLowerCase().includes(searchTerm)) ||
               (record.student_group && record.student_group.toLowerCase().includes(searchTerm));
    });
    displayRecords(filtered);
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
    const isValid = await checkAuth();
    if (!isValid) return;
    if (localStorage.getItem('darkMode') === 'true') document.body.classList.add('dark-mode');
    
    const searchInput = document.getElementById('searchInput');
    const clearSearch = document.getElementById('clearSearch');
    searchInput.addEventListener('input', searchRecords);
    clearSearch.addEventListener('click', () => { searchInput.value = ''; searchRecords(); searchInput.focus(); });
    
    await loadAttendance();
});