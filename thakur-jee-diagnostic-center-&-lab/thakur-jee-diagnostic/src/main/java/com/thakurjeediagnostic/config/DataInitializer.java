package com.thakurjeediagnostic.config;

import com.thakurjeediagnostic.entity.Admin;
import com.thakurjeediagnostic.entity.TestCategory;
import com.thakurjeediagnostic.repository.AdminRepository;
import com.thakurjeediagnostic.repository.BusinessSettingsRepository;
import com.thakurjeediagnostic.repository.TestCategoryRepository;
import com.thakurjeediagnostic.service.BusinessSettingsService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final AdminRepository adminRepository;
    private final TestCategoryRepository testCategoryRepository;
    private final BusinessSettingsRepository businessSettingsRepository;
    private final BusinessSettingsService businessSettingsService;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.owner.username:owner}")
    private String ownerUsername;

    @Value("${app.owner.full-name:Center Owner}")
    private String ownerFullName;

    @Value("${app.owner.email:owner@thakurjeediagnostic.in}")
    private String ownerEmail;

    @Value("${app.owner.password:}")
    private String ownerPassword;

    public DataInitializer(
            AdminRepository adminRepository,
            TestCategoryRepository testCategoryRepository,
            BusinessSettingsRepository businessSettingsRepository,
            BusinessSettingsService businessSettingsService,
            PasswordEncoder passwordEncoder
    ) {
        this.adminRepository = adminRepository;
        this.testCategoryRepository = testCategoryRepository;
        this.businessSettingsRepository = businessSettingsRepository;
        this.businessSettingsService = businessSettingsService;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        seedBusinessSettings();
        seedTestCategories();
        seedOwnerAdmin();
    }

    private void seedBusinessSettings() {
        if (businessSettingsRepository.count() == 0) {
            businessSettingsRepository.save(businessSettingsService.defaultSettings());
        }
    }

    private void seedTestCategories() {
        if (testCategoryRepository.count() > 0) {
            return;
        }
        List<TestCategory> defaults = List.of(
                buildCategory("Complete Blood & Hematology", "Pathology",
                        "CBC with ESR, peripheral blood smear, platelet evaluation, hemoglobin estimation, and coagulation screening.",
                        "EDTA Blood", "Same Day (4–6 hrs)", "No fasting required", 1),
                buildCategory("Clinical Biochemistry & Organ Panels", "Biochemistry",
                        "Liver Function Test (LFT), Kidney Function Test (KFT), Lipid Profile, Blood Glucose, HbA1c, and Electrolytes.",
                        "Serum / Plasma", "Same Day (6–8 hrs)", "10–12 hours overnight fasting advised for Lipid & Fasting Sugar", 2),
                buildCategory("Thyroid & Hormonal Assays", "Endocrinology",
                        "TSH, Free T3, Free T4, Total Thyroid Profile, Vitamin D, Vitamin B12, Ferritin, and reproductive hormone evaluations.",
                        "Serum", "Same Day / 24 hrs", "Morning sample preferred", 3),
                buildCategory("Microbiology & Infectious Screening", "Microbiology",
                        "Blood, urine, and sputum culture & sensitivity, Dengue, Malaria, Typhoid, Widal, Viral serology, and CRP.",
                        "Blood / Urine / Swab", "24–48 hrs (Culture)", "Collect mid-stream sterile sample before starting antibiotics", 4),
                buildCategory("Cardiac & ECG Diagnostics", "Cardiology",
                        "Digital 12-Lead ECG, Troponin I, Lipid risk evaluation, hs-CRP, and pre-operative cardiac assessment panels.",
                        "ECG / Serum", "Immediate (ECG) / 6 hrs", "Wear comfortable loose clothing for ECG", 5),
                buildCategory("Preventive Health Checkups", "Preventive Care",
                        "Comprehensive annual screening profiles for adults, senior citizens, diabetes monitoring, and antenatal maternal care.",
                        "Blood & Urine", "Same Day Evening", "10–12 hours fasting recommended", 6),
                buildCategory("Clinical Pathology & Urine Analysis", "Clinical Pathology",
                        "Routine and microscopic urine examination, stool occult blood, semen analysis, and body fluid microscopy.",
                        "Urine / Stool / Fluid", "Same Day (3–4 hrs)", "Use sterile container provided by the lab", 7),
                buildCategory("Ultrasound & Diagnostic Imaging", "Radiology & Imaging",
                        "Abdominal, pelvic, obstetric, and thyroid ultrasound evaluations conducted under qualified medical supervision.",
                        "Non-Invasive Imaging", "Same Day Report", "Drink water 1 hour prior for pelvic/lower abdomen scans", 8)
        );
        testCategoryRepository.saveAll(defaults);
    }

    private void seedOwnerAdmin() {
        if (adminRepository.countByRole(Admin.Role.OWNER) > 0) {
            return;
        }
        if (ownerPassword == null || ownerPassword.isBlank()) {
            log.warn("No OWNER admin account exists yet. Set ADMIN_INITIAL_PASSWORD environment variable and restart to bootstrap the owner account securely.");
            return;
        }
        Admin owner = new Admin();
        owner.setUsername(ownerUsername.trim().toLowerCase());
        owner.setFullName(ownerFullName.trim());
        owner.setEmail(ownerEmail.trim().toLowerCase());
        owner.setPasswordHash(passwordEncoder.encode(ownerPassword));
        owner.setRole(Admin.Role.OWNER);
        owner.setActive(true);
        adminRepository.save(owner);
        log.info("Owner administrator account '{}' initialized.", owner.getUsername());
    }

    private TestCategory buildCategory(
            String name, String dept, String desc, String sample, String turnaround, String prep, int order
    ) {
        TestCategory c = new TestCategory();
        c.setName(name);
        c.setDepartment(dept);
        c.setDescription(desc);
        c.setSampleType(sample);
        c.setReportTurnaround(turnaround);
        c.setPreparationNote(prep);
        c.setActive(true);
        c.setDisplayOrder(order);
        return c;
    }
}
