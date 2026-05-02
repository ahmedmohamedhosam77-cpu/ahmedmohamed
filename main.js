const API_BASE = '/api';
let authToken = localStorage.getItem('access_token');

async function apiCall(endpoint, options = {}) {
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers
    };
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Something went wrong');
        return data;
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

function showPopup(popup) {
    document.querySelectorAll('.popup').forEach(p => p.classList.remove('active'));
    if (popup) popup.classList.add('active');
}

function hideAllPopups() {
    document.querySelectorAll('.popup').forEach(p => p.classList.remove('active'));
}

function showError(element, message) {
    if (element) {
        element.textContent = message;
        element.style.display = 'block';
        setTimeout(() => { element.style.display = 'none'; }, 3000);
    }
}

function initDarkMode() {
    const themeToggle = document.getElementById('themeToggle');
    if (!themeToggle) return;
    const isDark = localStorage.getItem('darkMode') === 'true';
    if (isDark) {
        document.body.classList.add('dark-mode');
        themeToggle.innerHTML = '<i class="fas fa-sun"></i>';
    }
    themeToggle.addEventListener('click', () => {
        document.body.classList.toggle('dark-mode');
        const isDarkNow = document.body.classList.contains('dark-mode');
        localStorage.setItem('darkMode', isDarkNow);
        themeToggle.innerHTML = isDarkNow ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
    });
}

async function checkExistingSession() {
    if (!authToken) return;
    try {
        const data = await apiCall('/auth/me');
        if (data.type === 'student') window.location.href = '/stu';
        else if (data.type === 'doctor') window.location.href = '/doc';
    } catch (error) {
        localStorage.removeItem('access_token');
        authToken = null;
    }
}

async function studentLogin() {
    const studentId = document.getElementById('studentLoginID').value.trim();
    const password = document.getElementById('studentLoginPass').value;
    const errorEl = document.getElementById('studentLoginError');
    if (!studentId || !password) return showError(errorEl, 'Please enter ID and password');
    if (!/^\d{7}$/.test(studentId)) return showError(errorEl, 'ID must be 7 digits');
    try {
        const data = await apiCall('/auth/student/login', {
            method: 'POST',
            body: JSON.stringify({ student_id: studentId, password })
        });
        authToken = data.access_token;
        localStorage.setItem('access_token', authToken);
        localStorage.setItem('currentStudent', JSON.stringify(data.student));
        window.location.href = '/stu';
    } catch (error) { showError(errorEl, error.message); }
}

async function studentRegister() {
    const name = document.getElementById('studentRegName').value.trim();
    const studentId = document.getElementById('studentRegID').value.trim();
    const password = document.getElementById('studentRegPass').value;
    const group = document.getElementById('studentRegGroup').value.trim();
    const errorEl = document.getElementById('studentRegError');
    if (!studentId || !password || !group) return showError(errorEl, 'ID, password and group are required');
    if (!/^\d{7}$/.test(studentId)) return showError(errorEl, 'ID must be 7 digits');
    try {
        const data = await apiCall('/auth/student/register', {
            method: 'POST',
            body: JSON.stringify({ student_id: studentId, password, group, name: name || null })
        });
        authToken = data.access_token;
        localStorage.setItem('access_token', authToken);
        localStorage.setItem('currentStudent', JSON.stringify(data.student));
        window.location.href = '/stu';
    } catch (error) { showError(errorEl, error.message); }
}

async function doctorLogin() {
    const email = document.getElementById('doctorLoginEmail').value.trim();
    const password = document.getElementById('doctorLoginPass').value;
    const errorEl = document.getElementById('doctorLoginError');
    if (!email || !password) return showError(errorEl, 'Please enter email and password');
    try {
        const data = await apiCall('/auth/doctor/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });
        authToken = data.access_token;
        localStorage.setItem('access_token', authToken);
        localStorage.setItem('currentDoctor', JSON.stringify(data.doctor));
        window.location.href = '/doc';
    } catch (error) { showError(errorEl, error.message); }
}

async function doctorRegister() {
    const name = document.getElementById('docRegName').value.trim();
    const email = document.getElementById('docRegEmail').value.trim();
    const password = document.getElementById('docRegPass').value;
    const errorEl = document.getElementById('doctorRegError');
    if (!name || !email || !password) return showError(errorEl, 'All fields are required');
    try {
        const data = await apiCall('/auth/doctor/register', {
            method: 'POST',
            body: JSON.stringify({ name, email, password })
        });
        authToken = data.access_token;
        localStorage.setItem('access_token', authToken);
        localStorage.setItem('currentDoctor', JSON.stringify(data.doctor));
        window.location.href = '/doc';
    } catch (error) { showError(errorEl, error.message); }
}

document.addEventListener('DOMContentLoaded', () => {
    initDarkMode();
    checkExistingSession();
    
    const studentPanel = document.getElementById('studentPanel');
    if (studentPanel) {
        studentPanel.querySelector('.open-btn').addEventListener('click', () => showPopup(document.getElementById('studentLoginPopup')));
    }
    
    document.getElementById('studentLoginBtn')?.addEventListener('click', studentLogin);
    document.getElementById('studentRegBtn')?.addEventListener('click', studentRegister);
    document.getElementById('showStudentRegister')?.addEventListener('click', (e) => { e.preventDefault(); showPopup(document.getElementById('studentRegisterPopup')); });
    document.getElementById('showStudentLogin')?.addEventListener('click', (e) => { e.preventDefault(); showPopup(document.getElementById('studentLoginPopup')); });
    document.getElementById('closeStudentLogin')?.addEventListener('click', hideAllPopups);
    document.getElementById('closeStudentReg')?.addEventListener('click', hideAllPopups);
    
    const doctorPanel = document.getElementById('doctorPanel');
    if (doctorPanel) {
        doctorPanel.querySelector('.open-btn').addEventListener('click', () => showPopup(document.getElementById('doctorChoicePopup')));
    }
    
    document.getElementById('createDoctorBtn')?.addEventListener('click', () => showPopup(document.getElementById('doctorRegisterPopup')));
    document.getElementById('loginDoctorBtn')?.addEventListener('click', () => showPopup(document.getElementById('doctorLoginPopup')));
    document.getElementById('closeDoctorChoice')?.addEventListener('click', hideAllPopups);
    document.getElementById('closeDoctorReg')?.addEventListener('click', hideAllPopups);
    document.getElementById('closeDoctorLogin')?.addEventListener('click', hideAllPopups);
    document.getElementById('doctorLoginBtn')?.addEventListener('click', doctorLogin);
    document.getElementById('doctorRegBtn')?.addEventListener('click', doctorRegister);
    
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideAllPopups(); });
    document.querySelectorAll('.popup').forEach(popup => {
        popup.addEventListener('click', (e) => { if (e.target === popup) hideAllPopups(); });
    });
});