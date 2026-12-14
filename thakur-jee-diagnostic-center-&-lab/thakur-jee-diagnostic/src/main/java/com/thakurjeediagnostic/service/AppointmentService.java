package com.thakurjeediagnostic.service;

import com.thakurjeediagnostic.dto.AppointmentRequest;
import com.thakurjeediagnostic.dto.AppointmentResponse;
import com.thakurjeediagnostic.dto.DashboardSummaryDto;
import com.thakurjeediagnostic.dto.StatusUpdateRequest;
import com.thakurjeediagnostic.entity.Admin;
import com.thakurjeediagnostic.entity.Appointment;
import com.thakurjeediagnostic.entity.AppointmentStatus;
import com.thakurjeediagnostic.entity.TestCategory;
import com.thakurjeediagnostic.repository.AdminRepository;
import com.thakurjeediagnostic.repository.AppointmentRepository;
import com.thakurjeediagnostic.repository.TestCategoryRepository;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Service
public class AppointmentService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String REF_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    public record ReportDownload(Resource resource, String originalName, String contentType) {}

    private final AppointmentRepository appointmentRepository;
    private final TestCategoryRepository testCategoryRepository;
    private final AdminRepository adminRepository;
    private final ReportStorageService reportStorageService;

    public AppointmentService(
            AppointmentRepository appointmentRepository,
            TestCategoryRepository testCategoryRepository,
            AdminRepository adminRepository,
            ReportStorageService reportStorageService
    ) {
        this.appointmentRepository = appointmentRepository;
        this.testCategoryRepository = testCategoryRepository;
        this.adminRepository = adminRepository;
        this.reportStorageService = reportStorageService;
    }

    @Transactional
    public AppointmentResponse createAppointment(AppointmentRequest req) {
        return createAppointment(req, null);
    }

    @Transactional
    public AppointmentResponse createAppointment(AppointmentRequest req, MultipartFile reportFile) {
        TestCategory category = testCategoryRepository.findById(req.testCategoryId())
                .filter(TestCategory::isActive)
                .orElseThrow(() -> new IllegalArgumentException("Selected test category is unavailable."));

        Appointment appointment = new Appointment();
        appointment.setBookingReference(generateReference(req.appointmentDate()));
        appointment.setPatientName(req.patientName().trim());
        appointment.setMobileNumber(req.mobileNumber().trim());
        appointment.setEmail(req.email() != null && !req.email().isBlank() ? req.email().trim() : null);
        appointment.setTestCategory(category);
        appointment.setAppointmentDate(req.appointmentDate());
        appointment.setPreferredTime(req.preferredTime().trim());
        appointment.setMessage(req.message() != null && !req.message().isBlank() ? req.message().trim() : null);
        appointment.setStatus(AppointmentStatus.PENDING);

        if (reportFile != null && !reportFile.isEmpty()) {
            ReportStorageService.StoredReport stored = reportStorageService.storeReport(reportFile);
            if (stored != null) {
                appointment.setReportFileName(stored.storedFileName());
                appointment.setReportOriginalName(stored.originalName());
                appointment.setReportContentType(stored.contentType());
                appointment.setReportSizeBytes(stored.sizeBytes());
            }
        }

        return AppointmentResponse.fromEntity(appointmentRepository.save(appointment));
    }

    @Transactional(readOnly = true)
    public ReportDownload getAttachedReport(Long appointmentId) {
        Appointment appointment = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new IllegalArgumentException("Appointment not found."));
        if (appointment.getReportFileName() == null || appointment.getReportFileName().isBlank()) {
            throw new IllegalArgumentException("No report attached to this appointment.");
        }
        Resource resource = reportStorageService.loadReport(appointment.getReportFileName());
        return new ReportDownload(
                resource,
                appointment.getReportOriginalName() != null ? appointment.getReportOriginalName() : "patient-report",
                appointment.getReportContentType() != null ? appointment.getReportContentType() : "application/octet-stream"
        );
    }

    @Transactional(readOnly = true)
    public List<AppointmentResponse> searchAppointments(
            AppointmentStatus status,
            Long categoryId,
            LocalDate date,
            String search
    ) {
        String cleanSearch = (search != null && !search.isBlank()) ? search.trim() : null;
        return appointmentRepository.searchAppointments(status, categoryId, date, cleanSearch)
                .stream()
                .map(AppointmentResponse::fromEntity)
                .toList();
    }

    @Transactional
    public AppointmentResponse updateStatus(Long id, StatusUpdateRequest req, String adminUsername) {
        Appointment appointment = appointmentRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Appointment not found."));

        Admin admin = adminRepository.findByUsernameIgnoreCase(adminUsername).orElse(null);
        appointment.setStatus(req.status());
        if (req.adminNotes() != null) {
            appointment.setAdminNotes(req.adminNotes().trim());
        }
        appointment.setUpdatedByAdmin(admin);

        return AppointmentResponse.fromEntity(appointmentRepository.save(appointment));
    }

    @Transactional(readOnly = true)
    public DashboardSummaryDto getDashboardSummary() {
        List<AppointmentResponse> recent = appointmentRepository.searchAppointments(null, null, null, null)
                .stream()
                .limit(8)
                .map(AppointmentResponse::fromEntity)
                .toList();

        return new DashboardSummaryDto(
                appointmentRepository.count(),
                appointmentRepository.countByStatus(AppointmentStatus.PENDING),
                appointmentRepository.countByStatus(AppointmentStatus.CONFIRMED),
                appointmentRepository.countByStatus(AppointmentStatus.COMPLETED),
                appointmentRepository.countByStatus(AppointmentStatus.CANCELLED),
                appointmentRepository.countByAppointmentDate(LocalDate.now()),
                testCategoryRepository.findByActiveTrueOrderByDisplayOrderAscNameAsc().size(),
                recent
        );
    }

    private String generateReference(LocalDate date) {
        StringBuilder suffix = new StringBuilder(4);
        for (int i = 0; i < 4; i++) {
            suffix.append(REF_CHARS.charAt(RANDOM.nextInt(REF_CHARS.length())));
        }
        return "TJ-" + date.format(DateTimeFormatter.BASIC_ISO_DATE) + "-" + suffix;
    }
}
