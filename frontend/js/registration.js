document.addEventListener('DOMContentLoaded', () => {
    requireAuth();

    const role = Auth.getRole();
    if (!['doctor', 'nurse'].includes(role)) {
        window.location.href = 'index.html';
        return;
    }

    const form = document.getElementById('registrationForm');
    const messageBox = document.getElementById('formMessage');
    const previewBox = document.getElementById('schedulePreview');
    const dobInput = document.getElementById('dob');

    if (dobInput) {
        dobInput.max = new Date().toISOString().slice(0, 10);
    }

    const showMessage = (type, text) => {
        messageBox.innerHTML = `<div class="alert alert-${type} mb-0">${text}</div>`;
    };

    const renderSchedulePreview = (schedule) => {
        previewBox.innerHTML = `
          <div class="card">
            <div class="card-body">
              <h2 class="h6 mb-3 brand-text">Generated Schedule</h2>
              <div class="table-responsive">
                <table class="table table-sm mb-0">
                  <thead>
                    <tr><th class="ps-0">Vaccine</th><th>Dose</th><th>Due Date</th><th class="pe-0">Status</th></tr>
                  </thead>
                  <tbody>
                    ${schedule.map((item) => `<tr><td class="ps-0">${item.name}</td><td>${item.dose_number}</td><td>${item.due_date}</td><td class="pe-0"><span class="badge ${item.status === 'completed' ? 'bg-success' : (item.status === 'overdue' ? 'bg-danger' : 'bg-warning text-dark')}">${item.status}</span></td></tr>`).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        `;
    };

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        messageBox.innerHTML = '';

        const payload = {
            full_name: document.getElementById('childName').value.trim(),
            date_of_birth: document.getElementById('dob').value,
            guardian_phone: document.getElementById('guardianPhone').value.trim(),
            preferred_language: document.getElementById('preferredLanguage').value,
            parent_id: Number(document.getElementById('parentId').value)
        };

        if (!payload.full_name || !payload.date_of_birth || !payload.guardian_phone || !payload.parent_id) {
            showMessage('danger', 'All required fields must be provided.');
            return;
        }

        try {
            const result = await OPVApp.apiRequest('/children', {
                method: 'POST',
                body: JSON.stringify(payload)
            });

            const scheduleResult = await OPVApp.fetchChildSchedule(result.childId);
            showMessage('success', 'Child registered successfully.');
            renderSchedulePreview(scheduleResult.schedule);
            form.reset();
            if (dobInput) {
                dobInput.max = new Date().toISOString().slice(0, 10);
            }
        } catch (error) {
            showMessage('danger', error.message || 'Registration failed');
        }
    });
});