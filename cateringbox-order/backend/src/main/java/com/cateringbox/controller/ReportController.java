package com.cateringbox.controller;

import com.cateringbox.service.MealOrderService;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reports")
public class ReportController {
  private final MealOrderService mealOrderService;

  public ReportController(MealOrderService mealOrderService) {
    this.mealOrderService = mealOrderService;
  }

  @GetMapping("/daily")
  public Map<String, Object> getDailyReport(@RequestParam(required = false) String date) {
    return mealOrderService.getDailyReport(date);
  }
}
