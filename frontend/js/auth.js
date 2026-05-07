(function () {
    const API_URL = '/api/v1';
    const getLoginUrl = () => new URL('login.html', window.location.href).toString();

    const Auth = {
        login: async (phone, password) => {
            try {
                const response = await fetch(`${API_URL}/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ phone, password })
                });
                const data = await response.json();
                if (response.ok) {
                    localStorage.setItem('opv_token', data.token);
                    localStorage.setItem('opv_role', data.role);
                    localStorage.setItem('opv_user_name', data.name);
                    localStorage.setItem('opv_user_id', data.id);
                    localStorage.setItem('opv_sms_enabled', data.sms_notifications_enabled !== false);
                    window.location.href = 'index.html';
                } else {
                    return data.error || 'Login failed';
                }
            } catch (error) {
                return 'Connection error';
            }
        },
        logout: (event) => {
            console.log('Logging out...');
            if (event && typeof event.preventDefault === 'function') {
                event.preventDefault();
            }

            localStorage.removeItem('opv_token');
            localStorage.removeItem('opv_role');
            localStorage.removeItem('opv_user_name');
            localStorage.removeItem('opv_user_id');
            localStorage.removeItem('opv_sms_enabled');

            window.location.replace(getLoginUrl());
        },
        getToken: () => localStorage.getItem('opv_token'),
        getRole: () => localStorage.getItem('opv_role'),
        getUserName: () => localStorage.getItem('opv_user_name'),
        getUserId: () => Number(localStorage.getItem('opv_user_id')),
        getSmsEnabled: () => localStorage.getItem('opv_sms_enabled') !== 'false',
        isAuthenticated: () => !!localStorage.getItem('opv_token')
    };
    window.Auth = Auth;

    window.requireAuth = function () {
        if (!Auth.isAuthenticated()) {
            window.location.replace(getLoginUrl());
        }
    };

    window.addEventListener('pageshow', () => {
        const protectedPage = /(?:index|records|registration|alerts)\.html$/.test(window.location.pathname);
        if (protectedPage && !Auth.isAuthenticated()) {
            window.location.replace(getLoginUrl());
        }
    });

    document.addEventListener('DOMContentLoaded', () => {
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const phone = document.getElementById('phone').value;
                const password = document.getElementById('password').value;
                const alertNode = document.getElementById('loginAlert');

                const error = await Auth.login(phone, password);
                if (error) {
                    alertNode.innerHTML = `<div class="alert alert-danger">${error}</div>`;
                }
            });
        }
    });
})();
