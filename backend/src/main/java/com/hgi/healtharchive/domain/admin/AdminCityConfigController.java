package com.hgi.healtharchive.domain.admin;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin/city-configs")
@RequiredArgsConstructor
public class AdminCityConfigController {

    private final AdminCityConfigService adminCityConfigService;

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> getCityConfigs() {
        return ApiResponse.ok(adminCityConfigService.getAll());
    }

    @PutMapping("/{code}")
    public ApiResponse<Map<String, Object>> updateCityConfig(@PathVariable String code,
                                                             @RequestBody CityConfigUpdateDto dto) {
        return ApiResponse.ok(adminCityConfigService.updateCity(code, dto));
    }
}
