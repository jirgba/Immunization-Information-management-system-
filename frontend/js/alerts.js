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
    const statusFilter = document.getElementById('statusFilter');
    const searchAlerts = document.getElementById('searchAlerts');
    const refreshBtn = document.getElementById('refreshAlerts');

    const statSent = document.getElementById('statSent');
    const statFailed = document.getElementById('statFailed');
    const statPending = document.getElementById('statPending');
    const statTotal = document.getElementById('statTotal');

    let allAlerts = [];

    const fetchAlerts = async () => {
        try {
            return await OPVApp.apiRequest('/alerts');
        } catch (error) {
            console.error('Error fetching alerts:', error);
            if (pageAlert) {
                pageAlert.innerHTML = `<div class="alert alert-danger">Failed to load alerts</div>`;
            }
            return [];
        }
    };

    const fetchStats = async () => {
        try {
            const stats = await OPVApp.apiRequest('/alerts/stats');
            if (statSent) statSent.textContent = stats.sent_count || 0;
            if (statFailed) statFailed.textContent = stats.failed_count || 0;
            if (statPending) statPending.textContent = stats.pending_count || 0;
            if (statTotal) statTotal.textContent = stats.total_count || 0;
        } catch (error) {
            console.error('Error fetching stats:', error);
        }
    };

    const getFilteredAlerts = () => {
        const query = searchAlerts.value.trim().toLowerCase();
        const filter = statusFilter.value;

        return allAlerts.filter((alert) => {
            const nameMatch = alert.full_name.toLowerCase().includes(query);
            if (!nameMatch) return false;
            if (filter === 'all') return true;
            return alert.status === filter;
        });
    };

    const renderAlerts = (alerts) => {
        if (!alerts.length) {
            tableBody.innerHTML = '';
            emptyState.style.display = 'block';
            return;
        }

        emptyState.style.display = 'none';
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

    const refreshData = async () => {
        allAlerts = await fetchAlerts();
        renderAlerts(getFilteredAlerts());
        await fetchStats();
    };

    statusFilter.addEventListener('change', () => renderAlerts(getFilteredAlerts()));
    searchAlerts.addEventListener('input', () => renderAlerts(getFilteredAlerts()));
    if (refreshBtn) refreshBtn.addEventListener('click', refreshData);

    const testSmsBtn = document.getElementById('sendTestSms');
    if (testSmsBtn) {
        testSmsBtn.addEventListener('click', async () => {
            const phone = document.getElementById('testPhone').value.trim();
            const resultDiv = document.getElementById('testSmsResult');
            
            if (!phone) {
                resultDiv.innerHTML = '<div class="alert alert-danger">Phone number is required</div>';
                return;
            }

            testSmsBtn.disabled = true;
            testSmsBtn.textContent = 'Sending...';

            try {
                const result = await OPVApp.apiRequest('/alerts/test-sms', {
                    method: 'POST',
                    body: JSON.stringify({ phone })
                });
                resultDiv.innerHTML = `<div class="alert alert-${result.success ? 'success' : 'danger'}">${result.message}</div>`;
            } catch (error) {
                resultDiv.innerHTML = `<div class="alert alert-danger">${error.message || 'Failed to send test SMS'}</div>`;
            } finally {
                testSmsBtn.disabled = false;
                testSmsBtn.textContent = 'Send Test';
            }
        });
    }

    const sendManualBtn = document.getElementById('sendManualSms');
    if (sendManualBtn) {
        sendManualBtn.addEventListener('click', async () => {
            const childId = document.getElementById('sendChildId').value;
            const resultDiv = document.getElementById('sendSmsResult');
            
            if (!childId) {
                resultDiv.innerHTML = '<div class="alert alert-danger">Child ID is required</div>';
                return;
            }

            sendManualBtn.disabled = true;
            sendManualBtn.textContent = 'Sending...';

            try {
                const result = await OPVApp.apiRequest('/alerts/send-manual', {
                    method: 'POST',
                    body: JSON.stringify({ childId: parseInt(childId) })
                });
                resultDiv.innerHTML = `<div class="alert alert-success">Sent ${result.results.length} reminder(s) for ${result.child}</div>`;
                await refreshData();
            } catch (error) {
                resultDiv.innerHTML = `<div class="alert alert-danger">${error.message || 'Failed to send reminders'}</div>`;
            } finally {
                sendManualBtn.disabled = false;
                sendManualBtn.textContent = 'Send Reminders';
            }
        });
    }

    await refreshData();
});
