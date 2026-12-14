package com.thakurjeediagnostic.repository;

import com.thakurjeediagnostic.entity.BusinessSettings;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface BusinessSettingsRepository extends JpaRepository<BusinessSettings, Long> {
    Optional<BusinessSettings> findTopByOrderByIdAsc();
}
