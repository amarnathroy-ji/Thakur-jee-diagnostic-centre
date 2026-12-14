// THAKUR JEE Diagnostic Center & Lab - Admin Portal Vanilla JS
function getCsrfToken() {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

async function adminFetch(url, options = {}) {
  const headers = Object.assign(
    { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': getCsrfToken() },
    options.headers || {}
  );
  const res = await fetch(url, Object.assign({}, options, { headers, credentials: 'same-origin' }));
  if (res.status === 401) {
    window.location.href = '/admin/login';
    throw new Error('Session expired');
  }
  if (res.status === 204) return null;
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

function escapeText(value) {
  return value == null ? '' : String(value);
}

// Dashboard Loader (Summary + Inline Test Category CRUD)
async function loadDashboard() {
  const kpiContainer = document.getElementById('dashboardKpis');
  if (!kpiContainer) return;
  try {
    const summary = await adminFetch('/api/admin/dashboard');
    document.getElementById('kpiTotal').textContent = summary.totalAppointments;
    document.getElementById('kpiPending').textContent = summary.pendingCount;
    document.getElementById('kpiConfirmed').textContent = summary.confirmedCount;
    document.getElementById('kpiCompleted').textContent = summary.completedCount;
    document.getElementById('kpiToday').textContent = summary.todayCount;
    document.getElementById('kpiCategories').textContent = summary.activeCategoriesCount;

    const tbody = document.getElementById('recentAppointmentsBody');
    if (tbody) {
      tbody.textContent = '';
      if (!summary.recentAppointments.length) {
        const row = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 5;
        td.textContent = 'No appointments recorded yet.';
        row.appendChild(td);
        tbody.appendChild(row);
      } else {
        summary.recentAppointments.forEach((a) => {
          const tr = document.createElement('tr');
          [a.bookingReference, a.patientName, a.testCategoryName, `${a.appointmentDate} · ${a.preferredTime}`, a.status].forEach((val, idx) => {
            const td = document.createElement('td');
            if (idx === 0 || idx === 3) td.className = 'tabular';
            td.textContent = escapeText(val);
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
        });
      }
    }
  } catch (err) {
    console.error(err);
  }
}

// Appointments Manager
async function loadAppointments() {
  const tbody = document.getElementById('appointmentsTableBody');
  if (!tbody) return;

  const status = document.getElementById('filterStatus')?.value || '';
  const date = document.getElementById('filterDate')?.value || '';
  const search = document.getElementById('filterSearch')?.value.trim() || '';

  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (date) params.set('date', date);
  if (search) params.set('search', search);

  const list = await adminFetch(`/api/admin/appointments?${params.toString()}`);
  tbody.textContent = '';

  if (!list.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 6;
    td.textContent = 'No appointments match the current filter.';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  list.forEach((a) => {
    const tr = document.createElement('tr');
    const cells = [
      a.bookingReference,
      `${a.patientName}\n${a.mobileNumber}${a.email ? ' · ' + a.email : ''}`,
      a.testCategoryName,
      `${a.appointmentDate} · ${a.preferredTime}`,
      a.status
    ];
    cells.forEach((text, i) => {
      const td = document.createElement('td');
      if (i === 0 || i === 3) td.className = 'tabular';
      td.style.whiteSpace = 'pre-line';
      td.textContent = escapeText(text);
      tr.appendChild(td);
    });

    const actionTd = document.createElement('td');
    actionTd.style.display = 'flex';
    actionTd.style.gap = '6px';
    actionTd.style.flexWrap = 'wrap';

    if (a.hasReport) {
      const dl = document.createElement('a');
      dl.href = `/api/admin/appointments/${a.id}/report`;
      dl.className = 'btn btn-outline';
      dl.style.padding = '5px 10px';
      dl.style.fontSize = '0.8rem';
      dl.textContent = `Report (${a.reportOriginalName || 'Download'})`;
      actionTd.appendChild(dl);
    }

    const actions = [
      { label: 'Confirm', status: 'CONFIRMED', cls: 'btn btn-green' },
      { label: 'Complete', status: 'COMPLETED', cls: 'btn btn-primary' },
      { label: 'Cancel', status: 'CANCELLED', cls: 'btn btn-outline' }
    ];
    actions.forEach((act) => {
      if (a.status !== act.status) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = act.cls;
        btn.style.padding = '5px 10px';
        btn.style.fontSize = '0.8rem';
        btn.textContent = act.label;
        btn.addEventListener('click', async () => {
          await adminFetch(`/api/admin/appointments/${a.id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: act.status, adminNotes: a.adminNotes || '' })
          });
          loadAppointments();
        });
        actionTd.appendChild(btn);
      }
    });
    tr.appendChild(actionTd);
    tbody.appendChild(tr);
  });
}

// Test Categories CRUD (used in Dashboard & Settings)
let editingCategoryId = null;

async function loadCategoriesAdmin() {
  const tbody = document.getElementById('categoriesTableBody');
  if (!tbody) return;
  const list = await adminFetch('/api/admin/test-categories');
  tbody.textContent = '';

  list.forEach((c) => {
    const tr = document.createElement('tr');
    [c.name, c.department, c.sampleType, c.reportTurnaround, c.active ? 'Active' : 'Inactive'].forEach((v) => {
      const td = document.createElement('td');
      td.textContent = escapeText(v);
      tr.appendChild(td);
    });

    const actionTd = document.createElement('td');
    actionTd.style.display = 'flex';
    actionTd.style.gap = '6px';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-outline';
    editBtn.style.padding = '5px 10px';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => {
      editingCategoryId = c.id;
      document.getElementById('catName').value = c.name;
      document.getElementById('catDept').value = c.department;
      document.getElementById('catSample').value = c.sampleType;
      document.getElementById('catTurnaround').value = c.reportTurnaround;
      document.getElementById('catPrep').value = c.preparationNote || '';
      document.getElementById('catDesc').value = c.description;
      document.getElementById('catOrder').value = c.displayOrder;
      document.getElementById('catActive').checked = c.active;
      document.getElementById('catSubmitBtn').textContent = 'Update Category';
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-outline';
    delBtn.style.padding = '5px 10px';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', async () => {
      await adminFetch(`/api/admin/test-categories/${c.id}`, { method: 'DELETE' });
      loadCategoriesAdmin();
      loadDashboard();
    });

    actionTd.appendChild(editBtn);
    actionTd.appendChild(delBtn);
    tr.appendChild(actionTd);
    tbody.appendChild(tr);
  });
}

async function initSettingsPage() {
  const settingsForm = document.getElementById('businessSettingsForm');
  if (settingsForm) {
    const s = await adminFetch('/api/admin/settings');
    ['businessName', 'address', 'phonePrimary', 'phoneSecondary', 'email', 'weekdayHours', 'saturdayHours', 'sundayHours', 'homeCollectionHours', 'emergencyNotice'].forEach((k) => {
      const el = document.getElementById(k);
      if (el) el.value = s[k] || '';
    });

    settingsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = {};
      ['businessName', 'address', 'phonePrimary', 'phoneSecondary', 'email', 'weekdayHours', 'saturdayHours', 'sundayHours', 'homeCollectionHours', 'emergencyNotice'].forEach((k) => {
        body[k] = document.getElementById(k).value;
      });
      await adminFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify(body) });
      const msg = document.getElementById('settingsMessage');
      if (msg) {
        msg.className = 'alert alert-success';
        msg.textContent = 'Working hours and center settings saved.';
      }
    });
  }

  const adminForm = document.getElementById('createAdminForm');
  if (adminForm) {
    const loadAdmins = async () => {
      const list = await adminFetch('/api/admin/admins');
      const tbody = document.getElementById('adminsTableBody');
      if (!tbody) return;
      tbody.textContent = '';
      list.forEach((u) => {
        const tr = document.createElement('tr');
        [u.username, u.fullName, u.email, u.role, u.active ? 'Active' : 'Inactive'].forEach((val) => {
          const td = document.createElement('td');
          td.textContent = escapeText(val);
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
    };
    loadAdmins();

    adminForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const feedback = document.getElementById('adminCreateFeedback');
      try {
        await adminFetch('/api/admin/admins', {
          method: 'POST',
          body: JSON.stringify({
            username: document.getElementById('newAdminUsername').value,
            fullName: document.getElementById('newAdminFullName').value,
            email: document.getElementById('newAdminEmail').value,
            password: document.getElementById('newAdminPassword').value
          })
        });
        adminForm.reset();
        feedback.className = 'alert alert-success';
        feedback.textContent = 'New admin account created with BCrypt password hashing.';
        loadAdmins();
      } catch (err) {
        feedback.className = 'alert alert-error';
        feedback.textContent = err.message;
      }
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  loadDashboard();
  loadAppointments();
  loadCategoriesAdmin();
  initSettingsPage();

  const filterForm = document.getElementById('appointmentFilterForm');
  if (filterForm) {
    filterForm.addEventListener('submit', (e) => {
      e.preventDefault();
      loadAppointments();
    });
    ['filterStatus', 'filterDate'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', loadAppointments);
    });
  }

  const catForm = document.getElementById('categoryForm');
  if (catForm) {
    catForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const feedback = document.getElementById('categoryFeedback');
      const payload = {
        name: document.getElementById('catName').value,
        department: document.getElementById('catDept').value,
        sampleType: document.getElementById('catSample').value,
        reportTurnaround: document.getElementById('catTurnaround').value,
        preparationNote: document.getElementById('catPrep').value,
        description: document.getElementById('catDesc').value,
        displayOrder: Number(document.getElementById('catOrder').value || 0),
        active: document.getElementById('catActive').checked
      };
      try {
        if (editingCategoryId) {
          await adminFetch(`/api/admin/test-categories/${editingCategoryId}`, {
            method: 'PUT',
            body: JSON.stringify(payload)
          });
          feedback.className = 'alert alert-success';
          feedback.textContent = 'Test category updated.';
        } else {
          await adminFetch('/api/admin/test-categories', {
            method: 'POST',
            body: JSON.stringify(payload)
          });
          feedback.className = 'alert alert-success';
          feedback.textContent = 'Test category added.';
        }
        editingCategoryId = null;
        catForm.reset();
        document.getElementById('catActive').checked = true;
        document.getElementById('catSubmitBtn').textContent = 'Add Test Category';
        loadCategoriesAdmin();
        loadDashboard();
      } catch (err) {
        feedback.className = 'alert alert-error';
        feedback.textContent = err.message;
      }
    });
  }
});
