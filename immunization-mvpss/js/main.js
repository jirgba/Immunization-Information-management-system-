(function () {
  const API_URL = '/api/v1';

  const OPVApp = {
    apiRequest: async (path, options = {}) => {
      const token = Auth.getToken();
      const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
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
      const now = new Date();
      const sevenDaysLater = new Date();
      sevenDaysLater.setDate(now.getDate() + 7);

      for (const child of children) {
        try {
          const scheduleData = await OPVApp.fetchChildSchedule(child.id);
          scheduleData.schedule.forEach((item) => {
            if (item.status === 'completed') {
              return;
            }

            const dueDate = new Date(item.due_date);
            if (dueDate < now) {
              overdue += 1;
            } else if (dueDate <= sevenDaysLater) {
              dueSoon += 1;
            }
          });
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

      const role = Auth.getRole();

      if (nameNode) {
        nameNode.textContent = Auth.getUserName() || 'User';
      }

      if (roleNode) {
        roleNode.textContent = (role || 'unknown').toUpperCase();
        roleNode.className = `badge ${role === 'parent' ? 'bg-info' : 'bg-primary'}`;
      }

      if (role === 'parent') {
        if (regLink) regLink.style.display = 'none';
        if (regBtn) regBtn.style.display = 'none';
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
    },

    updateNav: () => {
      const role = Auth.getRole();
      const regLink = document.getElementById('regLink');
      const alertsLink = document.getElementById('alertsLink');
      const adminOnly = ['doctor', 'nurse'].includes(role);

      if (regLink && !adminOnly) regLink.style.display = 'none';
      if (alertsLink && !adminOnly) alertsLink.style.display = 'none';
    }
  };
  window.OPVApp = OPVApp;

  document.addEventListener('DOMContentLoaded', () => {
    OPVApp.updateNav();
    if (window.location.pathname.endsWith('index.html') || window.location.pathname === '/' || window.location.pathname.endsWith('/')) {
      requireAuth();
      OPVApp.renderDashboard();
    }
  });
})();