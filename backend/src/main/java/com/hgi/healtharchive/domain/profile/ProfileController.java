package com.hgi.healtharchive.domain.profile;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/profiles")
@RequiredArgsConstructor
public class ProfileController {

    private final ProfileService profileService;

    @GetMapping
    public ApiResponse<List<HealthProfile>> listAll() {
        return ApiResponse.ok(profileService.getAllProfiles());
    }

    @GetMapping("/{key}")
    public ApiResponse<HealthProfile> getOne(@PathVariable String key) {
        return ApiResponse.ok(profileService.getByKey(key));
    }
}
