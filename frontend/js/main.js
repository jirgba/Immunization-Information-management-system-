(function () {
  const API_URL = '/api/v1';

  const OPVApp = {
    apiRequest: async (path, options = {}) => {
      const token = Auth.getToken();
      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        ...(options.headers || {})
      };

      const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers
      });

      const contentType = response.headers.get('content-type') || '';
      const payload = contentType.includes('application/json') ? await response.json() : null;

      if (!response.ok) {
        throw new Error(payload?.error || 'Request failed');
      }

      return payload;
    },

    fetchChildren: async () => {
      try {
        return await OPVApp.apiRequest('/children');
      } catch (error) {
        console.error('Error fetching children:', error);
        return [];
      }
    },

    fetchChildSchedule: async (childId) => {
      return OPVApp.apiRequest(`/children/${childId}/vaccines`);
    },

    computeDashboardStats: async (children) => {
      let dueSoon = 0;
      let overdue = 0;
      const now = OPVApp.todayDateOnly();
      const sevenDaysLater = new Date(now);
      sevenDaysLater.setDate(now.getDate() + 7);

      for (const child of children) {
        try {
          const scheduleData = await OPVApp.fetchChildSchedule(child.id);
          if (scheduleData && scheduleData.schedule) {
            scheduleData.schedule.forEach((item) => {
              if (item.status === 'completed') return;

              const dueDate = new Date(item.due_date);
              dueDate.setHours(0, 0, 0, 0);

              if (dueDate < now) {
                overdue += 1;
              } else if (dueDate <= sevenDaysLater) {
                dueSoon += 1;
              }
            });
          }
        } catch (error) {
          console.error(`Could not compute stats for child ${child.id}`, error);
        }
      }

      return { dueSoon, overdue };
    },

    renderDashboard: async () => {
      const nameNode = document.getElementById('userName');
      const roleNode = document.getElementById('userRole');
      const totalNode = document.getElementById('totalChildren');
      const upcomingNode = document.getElementById('upcomingAppointments');
      const overdueNode = document.getElementById('overdueDoses');
      const regLink = document.getElementById('regLink');
      const regBtn = document.getElementById('regBtn');
      const viewAlertsBtn = document.getElementById('viewAlertsBtn');
      const smsSettingsCard = document.getElementById('smsSettingsCard');
      const smsStatsCard = document.getElementById('smsStatsCard');
      const smsSentCount = document.getElementById('smsSentCount');
      const smsToggle = document.getElementById('smsToggle');
      const smsStatusText = document.getElementById('smsStatusText');

      const role = Auth.getRole();

      if (nameNode) nameNode.textContent = Auth.getUserName() || 'User';
      if (roleNode) {
        roleNode.textContent = (role || 'unknown').toUpperCase();
        roleNode.className = `badge ${role === 'parent' ? 'bg-info' : 'bg-primary'}`;
      }

      if (adminOnly) {
        if (regLink) regLink.style.display = '';
        if (regBtn) regBtn.style.display = '';
        if (viewAlertsBtn) viewAlertsBtn.style.display = '';
      }

      if (role === 'parent' && smsSettingsCard) {
        smsSettingsCard.style.display = 'block';
      }

      const children = await OPVApp.fetchChildren();
      if (Array.isArray(children) && totalNode) {
        totalNode.textContent = children.length;
      }

      if (Array.isArray(children) && (upcomingNode || overdueNode)) {
        const stats = await OPVApp.computeDashboardStats(children);
        if (upcomingNode) upcomingNode.textContent = stats.dueSoon;
        if (overdueNode) overdueNode.textContent = stats.overdue;
      }

      if (smsStatsCard && ['doctor', 'nurse'].includes(role)) {
        smsStatsCard.style.display = 'flex';
        try {
          const smsStats = await OPVApp.apiRequest('/alerts/stats');
          if (smsSentCount) smsSentCount.textContent = smsStats.sent_today || 0;
        } catch (e) {
          console.error('Failed to load SMS stats:', e);
        }
      }

      if (smsToggle && role === 'parent') {
        const profile = await OPVApp.apiRequest('/auth/profile');
        smsToggle.checked = profile.sms_notifications_enabled !== false;
        if (smsStatusText) smsStatusText.textContent = smsToggle.checked ? 'Enabled' : 'Disabled';

        smsToggle.addEventListener('change', async () => {
          try {
            await OPVApp.apiRequest('/auth/profile', {
              method: 'PUT',
              body: JSON.stringify({ sms_notifications_enabled: smsToggle.checked })
            });
            if (smsStatusText) smsStatusText.textContent = smsToggle.checked ? 'Enabled' : 'Disabled';
            const alertDiv = document.getElementById('smsSettingsAlert');
            if (alertDiv) {
              alertDiv.innerHTML = `<div class="alert alert-success">SMS notifications ${smsToggle.checked ? 'enabled' : 'disabled'}.</div>`;
              setTimeout(() => { alertDiv.innerHTML = ''; }, 3000);
            }
          } catch (error) {
            smsToggle.checked = !smsToggle.checked;
            const alertDiv = document.getElementById('smsSettingsAlert');
            if (alertDiv) {
              alertDiv.innerHTML = `<div class="alert alert-danger">Failed to update settings.</div>`;
            }
          }
        });
      }
    },

    updateNav: () => {
      const role = Auth.getRole();
      const regLink = document.getElementById('regLink');
      const alertsLink = document.getElementById('alertsLink');
      const logoutBtn = document.getElementById('logoutBtn');
      const adminOnly = ['doctor', 'nurse'].includes(role);

      if (regLink && adminOnly) regLink.style.display = '';
      if (alertsLink && adminOnly) alertsLink.style.display = '';
      if (logoutBtn) {
        logoutBtn.removeEventListener('click', Auth.logout);
        logoutBtn.addEventListener('click', Auth.logout);
      }
    },

    // Utility methods for reminders.js and other files
    todayDateOnly: () => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      return d;
    },

    daysBetween: (date1, date2) => {
      const d1 = new Date(date1);
      const d2 = new Date(date2);
      d1.setHours(0, 0, 0, 0);
      d2.setHours(0, 0, 0, 0);
      const diffTime = d2.getTime() - d1.getTime();
      return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    },

    formatISODate: (date) => {
      const d = new Date(date);
      return d.toISOString().split('T')[0];
    },

    requestNotificationPermissionOnce: async () => {
      if (!("Notification" in window)) return;
      if (Notification.permission === "default") {
        await Notification.requestPermission();
      }
    }
  };
  window.OPVApp = OPVApp;

  document.addEventListener('DOMContentLoaded', () => {
    OPVApp.updateNav();
    const path = window.location.pathname;
    const isDashboard = path.endsWith('index.html') || path === '/' || path.endsWith('/');
    if (isDashboard) {
      if (Auth.isAuthenticated()) {
        OPVApp.renderDashboard();
      } else {
        window.location.replace('login.html');
      }
    }
  });

})();