package com.hgi.healtharchive.domain.agent;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.hgi.HgiSnapshotScheduler;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/admin/agent/snapshots")
@RequiredArgsConstructor
public class AgentSnapshotAdminController {

    private final HgiSnapshotScheduler hgiSnapshotScheduler;
    private final FeatureSnapshotScheduler featureSnapshotScheduler;

    @PostMapping("/hgi/run-now")
    public ApiResponse<Map<String, Object>> runHgiSnapshot() {
        return ApiResponse.ok(hgiSnapshotScheduler.runNow());
    }

    @PostMapping("/features/run-now")
    public ApiResponse<Map<String, Object>> runFeatureSnapshot() {
        return ApiResponse.ok(featureSnapshotScheduler.runNow());
    }
}
