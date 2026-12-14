package com.thakurjeediagnostic.service;

import com.thakurjeediagnostic.dto.AdminCreateRequest;
import com.thakurjeediagnostic.entity.Admin;
import com.thakurjeediagnostic.repository.AdminRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

@Service
public class AdminService {

    private final AdminRepository adminRepository;
    private final PasswordEncoder passwordEncoder;

    public AdminService(AdminRepository adminRepository, PasswordEncoder passwordEncoder) {
        this.adminRepository = adminRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listAdmins() {
        return adminRepository.findAll().stream()
                .map(a -> Map.<String, Object>of(
                        "id", a.getId(),
                        "username", a.getUsername(),
                        "fullName", a.getFullName(),
                        "email", a.getEmail(),
                        "role", a.getRole().name(),
                        "active", a.isActive(),
                        "createdAt", a.getCreatedAt()
                ))
                .toList();
    }

    @Transactional
    public Map<String, Object> createAdminAccount(AdminCreateRequest req) {
        String normalizedUsername = req.username().trim().toLowerCase();
        String normalizedEmail = req.email().trim().toLowerCase();

        if (adminRepository.existsByUsernameIgnoreCase(normalizedUsername)) {
            throw new IllegalArgumentException("Username is already registered.");
        }
        if (adminRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new IllegalArgumentException("Email is already registered.");
        }

        Admin admin = new Admin();
        admin.setUsername(normalizedUsername);
        admin.setFullName(req.fullName().trim());
        admin.setEmail(normalizedEmail);
        admin.setPasswordHash(passwordEncoder.encode(req.password()));
        admin.setRole(Admin.Role.ADMIN);
        admin.setActive(true);

        Admin saved = adminRepository.save(admin);
        return Map.of(
                "id", saved.getId(),
                "username", saved.getUsername(),
                "fullName", saved.getFullName(),
                "email", saved.getEmail(),
                "role", saved.getRole().name(),
                "active", saved.isActive()
        );
    }

    @Transactional
    public void deactivateAdmin(Long adminId, String currentUsername) {
        Admin target = adminRepository.findById(adminId)
                .orElseThrow(() -> new IllegalArgumentException("Admin account not found."));
        if (target.getRole() == Admin.Role.OWNER) {
            throw new IllegalArgumentException("Owner account cannot be deactivated.");
        }
        if (target.getUsername().equalsIgnoreCase(currentUsername)) {
            throw new IllegalArgumentException("You cannot deactivate your own active account.");
        }
        target.setActive(false);
        adminRepository.save(target);
    }
}
