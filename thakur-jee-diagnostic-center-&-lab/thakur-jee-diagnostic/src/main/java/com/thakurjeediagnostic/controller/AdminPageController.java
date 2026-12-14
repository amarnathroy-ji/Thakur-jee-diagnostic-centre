package com.thakurjeediagnostic.controller;

import com.thakurjeediagnostic.service.BusinessSettingsService;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;

@Controller
@RequestMapping("/admin")
public class AdminPageController {

    private final BusinessSettingsService businessSettingsService;

    public AdminPageController(BusinessSettingsService businessSettingsService) {
        this.businessSettingsService = businessSettingsService;
    }

    private void attachAdminContext(Model model, Authentication auth, String activeNav) {
        model.addAttribute("activeNav", activeNav);
        model.addAttribute("settings", businessSettingsService.getSettings());
        if (auth != null) {
            model.addAttribute("currentUsername", auth.getName());
            boolean isOwner = auth.getAuthorities().stream()
                    .anyMatch(a -> "ROLE_OWNER".equals(a.getAuthority()));
            model.addAttribute("isOwner", isOwner);
        }
    }

    @GetMapping("/login")
    public String login(Model model) {
        model.addAttribute("settings", businessSettingsService.getSettings());
        return "admin/login";
    }

    @GetMapping("/dashboard")
    public String dashboard(Model model, Authentication auth) {
        attachAdminContext(model, auth, "dashboard");
        return "admin/dashboard";
    }

    @GetMapping("/appointments")
    public String appointments(Model model, Authentication auth) {
        attachAdminContext(model, auth, "appointments");
        return "admin/appointments";
    }

    @GetMapping("/settings")
    public String settings(Model model, Authentication auth) {
        attachAdminContext(model, auth, "settings");
        return "admin/settings";
    }
}
