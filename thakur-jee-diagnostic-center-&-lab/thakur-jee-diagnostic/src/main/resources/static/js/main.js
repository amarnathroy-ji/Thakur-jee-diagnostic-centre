// THAKUR JEE Diagnostic Center & Lab - Public Vanilla JS
document.addEventListener('DOMContentLoaded', () => {
  // Mobile menu toggle
  const menuBtn = document.getElementById('mobileMenuBtn');
  const navLinks = document.getElementById('primaryNav');
  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', () => {
      navLinks.classList.toggle('open');
    });
  }

  // Real-time multi-keyword search filter on /test-categories
  const searchInput = document.getElementById('categorySearch');
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  const deptButtons = document.querySelectorAll('[data-dept-filter]');
  const quickKeywordBtns = document.querySelectorAll('[data-quick-keyword]');
  const categoryCards = document.querySelectorAll('[data-category-card]');
  const resultCountEl = document.getElementById('categoryResultCount');
  const emptyStateEl = document.getElementById('categoryEmptyState');
  const resetFiltersBtn = document.getElementById('resetCategoryFiltersBtn');
  let selectedDept = 'ALL';

  function filterCategories() {
    if (!categoryCards.length) return;
    const rawQuery = (searchInput ? searchInput.value : '').trim().toLowerCase();
    const tokens = rawQuery.split(/\s+/).filter(Boolean);
    let visibleCount = 0;

    categoryCards.forEach((card) => {
      const dept = card.getAttribute('data-department') || '';
      const text = card.textContent.toLowerCase();
      const matchesDept = selectedDept === 'ALL' || dept === selectedDept;
      const matchesQuery = tokens.every((tok) => text.includes(tok));
      const visible = matchesDept && matchesQuery;
      card.style.display = visible ? '' : 'none';
      if (visible) visibleCount += 1;
    });

    if (clearSearchBtn) {
      clearSearchBtn.style.display = rawQuery ? 'inline-flex' : 'none';
    }
    if (resultCountEl) {
      resultCountEl.textContent = `Showing ${visibleCount} of ${categoryCards.length} categories`;
    }
    if (emptyStateEl) {
      emptyStateEl.style.display = visibleCount === 0 ? 'block' : 'none';
    }
  }

  if (searchInput) {
    searchInput.addEventListener('input', filterCategories);
  }
  if (clearSearchBtn && searchInput) {
    clearSearchBtn.addEventListener('click', () => {
      searchInput.value = '';
      filterCategories();
      searchInput.focus();
    });
  }
  quickKeywordBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!searchInput) return;
      searchInput.value = btn.getAttribute('data-quick-keyword') || '';
      filterCategories();
    });
  });
  deptButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedDept = btn.getAttribute('data-dept-filter') || 'ALL';
      deptButtons.forEach((b) => {
        b.classList.remove('btn-primary');
        b.classList.add('btn-outline');
      });
      btn.classList.remove('btn-outline');
      btn.classList.add('btn-primary');
      filterCategories();
    });
  });
  if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      selectedDept = 'ALL';
      deptButtons.forEach((b) => {
        const isAll = b.getAttribute('data-dept-filter') === 'ALL';
        b.classList.toggle('btn-primary', isAll);
        b.classList.toggle('btn-outline', !isAll);
      });
      filterCategories();
    });
  }
  filterCategories();

  // Appointment Booking Form Submission (supports optional previous report attachment)
  const bookingForm = document.getElementById('appointmentForm');
  if (bookingForm) {
    const dateInput = document.getElementById('appointmentDate');
    if (dateInput) {
      dateInput.min = new Date().toISOString().split('T')[0];
    }

    const params = new URLSearchParams(window.location.search);
    const presetCat = params.get('categoryId');
    const catSelect = document.getElementById('testCategoryId');
    if (presetCat && catSelect) {
      catSelect.value = presetCat;
    }

    const fileInput = document.getElementById('reportFile');
    const fileMeta = document.getElementById('reportFileMeta');
    const MAX_BYTES = 5 * 1024 * 1024;
    const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

    if (fileInput && fileMeta) {
      fileInput.addEventListener('change', () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) {
          fileMeta.textContent = '';
          return;
        }
        if (!ALLOWED_TYPES.includes(file.type)) {
          fileMeta.style.color = '#991B1B';
          fileMeta.textContent = 'Unsupported format. Please select a PDF, JPG, PNG, or WebP file.';
          fileInput.value = '';
          return;
        }
        if (file.size > MAX_BYTES) {
          fileMeta.style.color = '#991B1B';
          fileMeta.textContent = 'File exceeds 5 MB limit. Please upload a smaller report.';
          fileInput.value = '';
          return;
        }
        fileMeta.style.color = 'var(--green)';
        fileMeta.textContent = `Selected: ${file.name} (${(file.size / 1024).toFixed(0)} KB)`;
      });
    }

    bookingForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const feedback = document.getElementById('bookingFeedback');
      const confirmationBox = document.getElementById('bookingConfirmation');
      const submitBtn = document.getElementById('bookingSubmitBtn');

      if (feedback) {
        feedback.textContent = '';
        feedback.className = '';
      }

      const payload = {
        patientName: document.getElementById('patientName').value.trim(),
        mobileNumber: document.getElementById('mobileNumber').value.trim(),
        email: document.getElementById('email').value.trim() || null,
        testCategoryId: Number(document.getElementById('testCategoryId').value),
        appointmentDate: document.getElementById('appointmentDate').value,
        preferredTime: document.getElementById('preferredTime').value,
        message: document.getElementById('message').value.trim() || null
      };

      const selectedFile = fileInput && fileInput.files && fileInput.files[0];

      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting Request...';

      try {
        let res;
        if (selectedFile) {
          const formData = new FormData();
          formData.append('appointment', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
          formData.append('reportFile', selectedFile);
          res = await fetch('/api/public/appointments', {
            method: 'POST',
            body: formData
          });
        } else {
          res = await fetch('/api/public/appointments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        }

        const data = await res.json();

        if (!res.ok) {
          const msg = data.fields
            ? Object.values(data.fields).join(' | ')
            : (data.error || 'Could not schedule appointment. Please check your entries.');
          feedback.className = 'alert alert-error';
          feedback.textContent = msg;
          return;
        }

        bookingForm.reset();
        if (fileMeta) fileMeta.textContent = '';
        bookingForm.style.display = 'none';
        if (confirmationBox) {
          confirmationBox.style.display = 'block';
          document.getElementById('confRef').textContent = data.bookingReference;
          document.getElementById('confPatient').textContent = data.patientName;
          document.getElementById('confCategory').textContent = data.testCategoryName;
          document.getElementById('confSchedule').textContent = `${data.appointmentDate} · ${data.preferredTime}`;
          const confReportLabel = document.getElementById('confReportLabel');
          const confReport = document.getElementById('confReport');
          if (data.hasReport && data.reportOriginalName && confReport && confReportLabel) {
            confReportLabel.style.display = '';
            confReport.style.display = '';
            confReport.textContent = data.reportOriginalName;
          }
        }
      } catch (err) {
        feedback.className = 'alert alert-error';
        feedback.textContent = 'Network error while connecting to the appointment service. Please try again.';
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Confirm Appointment Request';
      }
    });
  }
});
