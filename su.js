const API_BASE = '/api';
let authToken = localStorage.getItem('access_token');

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

async function loadStats() {
    try {
        const data = await apiCall('/attendance/stats');
        document.getElementById('totalStudents').textContent = data.total_students;
        document.getElementById('totalLectures').textContent = data.total_lectures;
        document.getElementById('totalAttendance').textContent = data.total_attendance;
        document.getElementById('totalGroups').textContent = data.total_groups;
    } catch (error) { console.error('Error loading stats:', error); }
}

async function loadGroups() {
    try {
        const groups = await apiCall('/attendance/groups');
        const container = document.getElementById('groupsContainer');
        if (groups.groups.length === 0) { container.innerHTML = '<div class="no-data">No groups found</div>'; return; }
        container.innerHTML = '';
        for (const group of groups.groups) {
            const groupCard = document.createElement('div');
            groupCard.className = 'group-card';
            groupCard.innerHTML = `<h3>Group ${group}</h3><div class="group-stats" id="group-${group}-stats">Loading...</div>`;
            groupCard.addEventListener('click', () => { window.location.href = `/at?group=${group}`; });
            container.appendChild(groupCard);
            try {
                const summary = await apiCall(`/attendance/summary/group/${group}`);
                const statsDiv = document.getElementById(`group-${group}-stats`);
                if (statsDiv) { statsDiv.innerHTML = `<div class="stat">Students: ${summary.total_students}</div><div class="stat">Lectures: ${summary.lectures.length}</div>`; }
            } catch (err) { console.error(`Error loading group ${group}:`, err); }
        }
    } catch (error) { console.error('Error loading groups:', error); }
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
    
    await loadStats();
    await loadGroups();
});