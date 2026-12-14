package com.thakurjeediagnostic.controller;

import com.thakurjeediagnostic.dto.TestCategoryRequest;
import com.thakurjeediagnostic.entity.TestCategory;
import com.thakurjeediagnostic.service.TestCategoryService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/test-categories")
@PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
public class TestCategoryController {

    private final TestCategoryService testCategoryService;

    public TestCategoryController(TestCategoryService testCategoryService) {
        this.testCategoryService = testCategoryService;
    }

    @GetMapping
    public List<TestCategory> listAllCategories() {
        return testCategoryService.getAllCategories();
    }

    @GetMapping("/{id}")
    public TestCategory getCategory(@PathVariable Long id) {
        return testCategoryService.getCategoryById(id);
    }

    @PostMapping
    public ResponseEntity<TestCategory> createCategory(@Valid @RequestBody TestCategoryRequest request) {
        TestCategory created = testCategoryService.createCategory(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    public TestCategory updateCategory(
            @PathVariable Long id,
            @Valid @RequestBody TestCategoryRequest request
    ) {
        return testCategoryService.updateCategory(id, request);
    }

    @PatchMapping("/{id}/toggle")
    public TestCategory toggleCategoryStatus(@PathVariable Long id) {
        return testCategoryService.toggleActive(id);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, Object>> deleteCategory(@PathVariable Long id) {
        boolean hardDeleted = testCategoryService.deleteCategory(id);
        return ResponseEntity.ok(Map.of(
                "deleted", hardDeleted,
                "archived", !hardDeleted,
                "message", hardDeleted
                        ? "Test category permanently removed."
                        : "Test category archived because existing appointments reference it."
        ));
    }
}
