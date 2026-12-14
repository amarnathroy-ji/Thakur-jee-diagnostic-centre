package com.thakurjeediagnostic.repository;

import com.thakurjeediagnostic.entity.TestCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TestCategoryRepository extends JpaRepository<TestCategory, Long> {
    List<TestCategory> findByActiveTrueOrderByDisplayOrderAscNameAsc();
    List<TestCategory> findAllByOrderByDisplayOrderAscNameAsc();
    boolean existsByNameIgnoreCase(String name);
    Optional<TestCategory> findByNameIgnoreCase(String name);
}
