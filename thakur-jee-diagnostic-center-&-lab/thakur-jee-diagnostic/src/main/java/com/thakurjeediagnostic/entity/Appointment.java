package com.thakurjeediagnostic.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "appointments")
public class Appointment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "booking_reference", nullable = false, unique = true, length = 32)
    private String bookingReference;

    @Column(name = "patient_name", nullable = false, length = 120)
    private String patientName;

    @Column(name = "mobile_number", nullable = false, length = 20)
    private String mobileNumber;

    @Column(length = 160)
    private String email;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "test_category_id", nullable = false)
    private TestCategory testCategory;

    @Column(name = "appointment_date", nullable = false)
    private LocalDate appointmentDate;

    @Column(name = "preferred_time", nullable = false, length = 40)
    private String preferredTime;

    @Column(length = 600)
    private String message;

    @Column(name = "report_file_name", length = 120)
    private String reportFileName;

    @Column(name = "report_original_name", length = 200)
    private String reportOriginalName;

    @Column(name = "report_content_type", length = 80)
    private String reportContentType;

    @Column(name = "report_size_bytes")
    private Long reportSizeBytes;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private AppointmentStatus status = AppointmentStatus.PENDING;

    @Column(name = "admin_notes", length = 500)
    private String adminNotes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "updated_by_admin_id")
    private Admin updatedByAdmin;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getBookingReference() { return bookingReference; }
    public void setBookingReference(String bookingReference) { this.bookingReference = bookingReference; }

    public String getPatientName() { return patientName; }
    public void setPatientName(String patientName) { this.patientName = patientName; }

    public String getMobileNumber() { return mobileNumber; }
    public void setMobileNumber(String mobileNumber) { this.mobileNumber = mobileNumber; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public TestCategory getTestCategory() { return testCategory; }
    public void setTestCategory(TestCategory testCategory) { this.testCategory = testCategory; }

    public LocalDate getAppointmentDate() { return appointmentDate; }
    public void setAppointmentDate(LocalDate appointmentDate) { this.appointmentDate = appointmentDate; }

    public String getPreferredTime() { return preferredTime; }
    public void setPreferredTime(String preferredTime) { this.preferredTime = preferredTime; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public String getReportFileName() { return reportFileName; }
    public void setReportFileName(String reportFileName) { this.reportFileName = reportFileName; }

    public String getReportOriginalName() { return reportOriginalName; }
    public void setReportOriginalName(String reportOriginalName) { this.reportOriginalName = reportOriginalName; }

    public String getReportContentType() { return reportContentType; }
    public void setReportContentType(String reportContentType) { this.reportContentType = reportContentType; }

    public Long getReportSizeBytes() { return reportSizeBytes; }
    public void setReportSizeBytes(Long reportSizeBytes) { this.reportSizeBytes = reportSizeBytes; }

    public AppointmentStatus getStatus() { return status; }
    public void setStatus(AppointmentStatus status) { this.status = status; }

    public String getAdminNotes() { return adminNotes; }
    public void setAdminNotes(String adminNotes) { this.adminNotes = adminNotes; }

    public Admin getUpdatedByAdmin() { return updatedByAdmin; }
    public void setUpdatedByAdmin(Admin updatedByAdmin) { this.updatedByAdmin = updatedByAdmin; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
