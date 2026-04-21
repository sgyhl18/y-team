package com.hgi.healtharchive.domain.appointment;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/appointments")
@RequiredArgsConstructor
public class AppointmentController {

    private final AppointmentService appointmentService;

    @PostMapping("/{key}")
    public ApiResponse<Appointment> create(@PathVariable String key,
                                           @RequestBody AppointmentRequest req) {
        return ApiResponse.ok(appointmentService.create(key, req));
    }

    @GetMapping("/{key}")
    public ApiResponse<List<Appointment>> list(@PathVariable String key) {
        return ApiResponse.ok(appointmentService.list(key));
    }
}
