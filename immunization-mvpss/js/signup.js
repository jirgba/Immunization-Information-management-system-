(function () {
    const API_URL = 'http://localhost:3000/api/v1';

    const showAlert = (type, message) => {
        const alertNode = document.getElementById('signupAlert');
        if (!alertNode) return;
        alertNode.innerHTML = `<div class="alert alert-${type} mb-0">${message}</div>`;
    };

    document.addEventListener('DOMContentLoaded', () => {
        const form = document.getElementById('signupForm');
        if (!form) return;

        form.addEventListener('submit', async (event) => {
            event.preventDefault();

            const name = document.getElementById('name').value.trim();
            const phone = document.getElementById('phone').value.trim();
            const role = document.getElementById('role').value;
            const preferred_language = document.getElementById('language').value;
            const sms_notifications_enabled = document.getElementById('smsEnabled').checked;
            const password = document.getElementById('password').value;
            const confirmPassword = document.getElementById('confirmPassword').value;

            if (!name || !phone || !role || !password) {
                showAlert('danger', 'All fields are required.');
                return;
            }

            if (password !== confirmPassword) {
                showAlert('danger', 'Passwords do not match.');
                return;
            }

            try {
                const response = await fetch(`${API_URL}/auth/register`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        name,
                        phone,
                        role,
                        password,
                        preferred_language,
                        sms_notifications_enabled
                    })
                });

                const data = await response.json();
                if (!response.ok) {
                    showAlert('danger', data.error || 'Registration failed.');
                    return;
                }

                showAlert('success', 'Account created successfully. Redirecting to login...');
                window.setTimeout(() => {
                    window.location.href = 'login.html';
                }, 1200);
            } catch (error) {
                showAlert('danger', 'Unable to connect to server.');
            }
        });
    });
})();
