document.addEventListener('DOMContentLoaded', async () => {
    requireAuth();

    const role = Auth.getRole();
    if (!['doctor', 'nurse'].includes(role)) {
        window.location.href = 'index.html';
        return;
    }

    const tableBody = document.getElementById('alertsBody');
    const emptyState = document.getElementById('emptyState');
    const pageAlert = document.getElementById('pageAlert');

    const fetchAlerts = async () => {
        try {
            return await OPVApp.apiRequest('/alerts');
        } catch (error) {
            console.error('Error fetching alerts:', error);
            if (pageAlert) {
                pageAlert.innerHTML = `<div class="alert alert-danger">${error.message || 'Failed to load alert logs'}</div>`;
            }
            return [];
        }
    };

    const renderAlerts = (alerts) => {
        if (!alerts.length) {
            tableBody.innerHTML = '';
            emptyState.classList.remove('d-none');
            return;
        }

        emptyState.classList.add('d-none');
        tableBody.innerHTML = alerts.map((alert) => `
            <tr>
                <td class="ps-4 fw-medium">${alert.full_name}</td>
                <td>${alert.vaccine_name}</td>
                <td>
                    <span class="badge ${alert.status === 'sent' ? 'bg-success' : (alert.status === 'failed' ? 'bg-danger' : 'bg-warning text-dark')}">${alert.status}</span>
                </td>
                <td>${alert.sent_at ? new Date(alert.sent_at).toLocaleString() : '-'}</td>
                <td class="pe-4 small text-muted">${alert.message}</td>
            </tr>
        `).join('');
    };

    const alerts = await fetchAlerts();
    renderAlerts(alerts);
});
