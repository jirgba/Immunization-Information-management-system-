document.addEventListener('DOMContentLoaded', async () => {
    requireAuth();

    const role = Auth.getRole();
    const tableBody = document.getElementById('recordsBody');
    const emptyState = document.getElementById('emptyState');
    const searchInput = document.getElementById('searchInput');
    const statusFilter = document.getElementById('statusFilter');
    const pageAlert = document.getElementById('pageAlert');
    const parentPrefs = document.getElementById('parentPrefs');
    const parentPrefsForm = document.getElementById('parentPrefsForm');

    let childrenWithSchedules = [];

    const showError = (text) => {
        if (pageAlert) {
            pageAlert.innerHTML = `<div class="alert alert-danger">${text}</div>`;
        }
    };

    const fetchRecords = async () => {
        const children = await OPVApp.fetchChildren();
        const rows = [];
        for (const child of children) {
            const scheduleData = await OPVApp.fetchChildSchedule(child.id);
            rows.push({ ...child, schedule: scheduleData.schedule });
        }
        return rows;
    };

    const getFilteredChildren = () => {
        const query = searchInput.value.trim().toLowerCase();
        const filter = statusFilter.value;

        return childrenWithSchedules.filter((child) => {
            const nameMatch = child.full_name.toLowerCase().includes(query);
            if (!nameMatch) {
                return false;
            }

            if (filter === 'all') {
                return true;
            }

            return child.schedule.some((dose) => dose.status.toLowerCase() === filter.toLowerCase());
        });
    };

    const doseCellHtml = (childId, dose) => {
        const isDoctor = role === 'doctor';
        const markButton = (!dose.administered_date && isDoctor)
            ? `<button class="btn btn-sm btn-outline-success mt-2" data-action="administer" data-child-id="${childId}" data-vaccine-id="${dose.id}">Mark Administered</button>`
            : '';

        return `
          <div>
            <div>${dose.due_date}</div>
            <span class="badge ${dose.status === 'completed' ? 'bg-success' : (dose.status === 'overdue' ? 'bg-danger' : 'bg-warning text-dark')}">${dose.status}</span>
            ${markButton}
          </div>
        `;
    };

    const renderTable = () => {
        const children = getFilteredChildren();

        if (!children.length) {
            tableBody.innerHTML = '';
            emptyState.classList.remove('d-none');
            return;
        }

        emptyState.classList.add('d-none');
        tableBody.innerHTML = children.map((child) => {
            const doses = child.schedule.slice(0, 4);
            return `
              <tr>
                <td class="ps-4 fw-medium">${child.full_name}</td>
                <td>${child.date_of_birth}</td>
                <td>${doses[0] ? doseCellHtml(child.id, doses[0]) : '-'}</td>
                <td>${doses[1] ? doseCellHtml(child.id, doses[1]) : '-'}</td>
                <td>${doses[2] ? doseCellHtml(child.id, doses[2]) : '-'}</td>
                <td class="pe-4">${doses[3] ? doseCellHtml(child.id, doses[3]) : '-'}</td>
              </tr>
            `;
        }).join('');
    };

    tableBody.addEventListener('click', async (event) => {
        const target = event.target;
        if (!(target instanceof HTMLButtonElement) || target.dataset.action !== 'administer') {
            return;
        }

        const childId = target.dataset.childId;
        const vaccineId = target.dataset.vaccineId;
        if (!childId || !vaccineId) {
            return;
        }

        try {
            await OPVApp.apiRequest(`/children/${childId}/vaccines/${vaccineId}`, {
                method: 'POST',
                body: JSON.stringify({ administered_date: new Date().toISOString().slice(0, 10) })
            });
            childrenWithSchedules = await fetchRecords();
            renderTable();
        } catch (error) {
            showError(error.message || 'Failed to mark vaccine');
        }
    });

    if (parentPrefs && parentPrefsForm) {
        if (role !== 'parent') {
            parentPrefs.classList.add('d-none');
        } else {
            parentPrefsForm.addEventListener('submit', async (event) => {
                event.preventDefault();
                const childId = Number(document.getElementById('prefChildId').value);
                const preferred_language = document.getElementById('prefLanguage').value;
                const guardian_phone = document.getElementById('prefPhone').value.trim();

                try {
                    await OPVApp.apiRequest(`/children/${childId}`, {
                        method: 'PUT',
                        body: JSON.stringify({ preferred_language, guardian_phone })
                    });
                    if (pageAlert) {
                        pageAlert.innerHTML = '<div class="alert alert-success">Preferences updated.</div>';
                    }
                } catch (error) {
                    showError(error.message || 'Failed to update preferences');
                }
            });
        }
    }

    searchInput.addEventListener('input', renderTable);
    statusFilter.addEventListener('change', renderTable);

    try {
        childrenWithSchedules = await fetchRecords();
        renderTable();
    } catch (error) {
        showError(error.message || 'Failed to load records');
    }
});