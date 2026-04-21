package com.hgi.healtharchive.domain.medical;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@Slf4j
@RestController
@RequestMapping("/medical")
@RequiredArgsConstructor
public class MedicalAnalysisController {

    private final MedicalAnalysisService analysisService;

    /**
     * POST /api/v1/medical/analyze
     * Accepts a multipart file (PDF or image), returns AI analysis.
     */
    @PostMapping("/analyze")
    public ResponseEntity<?> analyze(@RequestParam("file") MultipartFile file) {
        if (file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "文件不能为空"));
        }

        log.info("Medical report analysis: filename={}, size={}, type={}",
                file.getOriginalFilename(), file.getSize(), file.getContentType());

        try {
            AnalysisResult result = analysisService.analyze(file);
            return ResponseEntity.ok(result);
        } catch (IllegalStateException e) {
            // API key not configured
            log.warn("Anthropic API key not set: {}", e.getMessage());
            return ResponseEntity.status(503).body(Map.of("error", "AI服务未配置，请联系管理员设置API密钥"));
        } catch (Exception e) {
            log.error("Medical analysis failed: {}", e.getMessage(), e);
            return ResponseEntity.status(500).body(Map.of("error", "报告解读失败：" + e.getMessage()));
        }
    }
}
