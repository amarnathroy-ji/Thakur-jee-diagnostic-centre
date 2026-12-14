package com.thakurjeediagnostic.controller;

import com.thakurjeediagnostic.service.BusinessSettingsService;
import com.thakurjeediagnostic.service.TestCategoryService;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class PublicPageController {

    private final TestCategoryService testCategoryService;
    private final BusinessSettingsService businessSettingsService;

    public PublicPageController(
            TestCategoryService testCategoryService,
            BusinessSettingsService businessSettingsService
    ) {
        this.testCategoryService = testCategoryService;
        this.businessSettingsService = businessSettingsService;
    }

    private void attachCommon(Model model, String activePage) {
        model.addAttribute("activePage", activePage);
        model.addAttribute("settings", businessSettingsService.getSettings());
    }

    @GetMapping("/")
    public String home(Model model) {
        attachCommon(model, "home");
        model.addAttribute("categories", testCategoryService.getActiveCategories());
        return "index";
    }

    @GetMapping("/about")
    public String about(Model model) {
        attachCommon(model, "about");
        return "about";
    }

    @GetMapping("/services")
    public String services(Model model) {
        attachCommon(model, "services");
        model.addAttribute("categories", testCategoryService.getActiveCategories());
        return "services";
    }

    @GetMapping("/test-categories")
    public String testCategories(Model model) {
        attachCommon(model, "categories");
        model.addAttribute("categories", testCategoryService.getActiveCategories());
        return "test-categories";
    }

    @GetMapping("/book-appointment")
    public String bookAppointment(Model model) {
        attachCommon(model, "book");
        model.addAttribute("categories", testCategoryService.getActiveCategories());
        return "book-appointment";
    }

    @GetMapping("/contact")
    public String contact(Model model) {
        attachCommon(model, "contact");
        return "contact";
    }
}
