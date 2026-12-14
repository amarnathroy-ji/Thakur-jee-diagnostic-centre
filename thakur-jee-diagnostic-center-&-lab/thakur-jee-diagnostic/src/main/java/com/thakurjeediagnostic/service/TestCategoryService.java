package com.thakurjeediagnostic.service;

import com.thakurjeediagnostic.dto.TestCategoryRequest;
import com.thakurjeediagnostic.entity.TestCategory;
import com.thakurjeediagnostic.repository.AppointmentRepository;
import com.thakurjeediagnostic.repository.TestCategoryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class TestCategoryService {

    private final TestCategoryRepository testCategoryRepository;
    private final AppointmentRepository appointmentRepository;

    public TestCategoryService(
            TestCategoryRepository testCategoryRepository,
            AppointmentRepository appointmentRepository
    ) {
        this.testCategoryRepository = testCategoryRepository;
        this.appointmentRepository = appointmentRepository;
    }

    @Transactional(readOnly = true)
    public List<TestCategory> getActiveCategories() {
        return testCategoryRepository.findByActiveTrueOrderByDisplayOrderAscNameAsc();
    }

    @Transactional(readOnly = true)
    public List<TestCategory> getAllCategories() {
        return testCategoryRepository.findAllByOrderByDisplayOrderAscNameAsc();
    }

    @Transactional(readOnly = true)
    public TestCategory getCategoryById(Long id) {
        return testCategoryRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Test category not found."));
    }

    @Transactional
    public TestCategory createCategory(TestCategoryRequest req) {
        String cleanName = req.name().trim();
        if (testCategoryRepository.existsByNameIgnoreCase(cleanName)) {
            throw new IllegalArgumentException("A test category with this name already exists.");
        }
        TestCategory category = new TestCategory();
        applyFields(category, req);
        return testCategoryRepository.save(category);
    }

    @Transactional
    public TestCategory updateCategory(Long id, TestCategoryRequest req) {
        TestCategory category = testCategoryRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Test category not found."));

        testCategoryRepository.findByNameIgnoreCase(req.name().trim())
                .filter(existing -> !existing.getId().equals(id))
                .ifPresent(existing -> {
                    throw new IllegalArgumentException("Another test category already uses this name.");
                });

        applyFields(category, req);
        return testCategoryRepository.save(category);
    }

    @Transactional
    public TestCategory toggleActive(Long id) {
        TestCategory category = testCategoryRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Test category not found."));
        category.setActive(!category.isActive());
        return testCategoryRepository.save(category);
    }

    @Transactional
    public boolean deleteCategory(Long id) {
        TestCategory category = testCategoryRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Test category not found."));
        if (appointmentRepository.existsByTestCategoryId(id)) {
            // Preserve referential integrity for existing appointments by archiving
            category.setActive(false);
            testCategoryRepository.save(category);
            return false;
        }
        testCategoryRepository.delete(category);
        return true;
    }

    private void applyFields(TestCategory c, TestCategoryRequest req) {
        c.setName(req.name().trim());
        c.setDepartment(req.department().trim());
        c.setDescription(req.description().trim());
        c.setSampleType(req.sampleType().trim());
        c.setReportTurnaround(req.reportTurnaround().trim());
        c.setPreparationNote(req.preparationNote() != null ? req.preparationNote().trim() : null);
        c.setActive(req.active());
        c.setDisplayOrder(req.displayOrder());
    }
}
