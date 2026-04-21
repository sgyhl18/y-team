package com.hgi.healtharchive.domain.hgi;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/admin/hgi")
@RequiredArgsConstructor
public class HgiBatchController {

    private final HgiBatchFacade facade;

    /** 触发全量 HGI 重新计算 */
    @PostMapping("/batch-recalc")
    public HgiBatchRecalcLog triggerBatchRecalc(
            @RequestParam(defaultValue = "manual") String triggeredBy) {
        return facade.triggerBatchRecalc(triggeredBy);
    }

    /** 查看最近10次批处理记录 */
    @GetMapping("/batch-recalc/logs")
    public List<HgiBatchRecalcLog> getRecentLogs() {
        return facade.getRecentLogs();
    }
}
