package com.hgi.healtharchive.domain.medical;

import java.util.List;

public record AnalysisResult(
        List<String> findings,
        String severity,        // low | medium | high
        String recommendedDept,
        String summary
) {}
