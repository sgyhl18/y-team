package com.hgi.healtharchive.domain.hgi;

import com.hgi.healtharchive.integration.ruleengine.local.LocalEngineBridge;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
public class HgiBatchFacade {

    private final ObjectProvider<LocalEngineBridge> localEngineBridgeProvider;

    public HgiBatchRecalcLog triggerBatchRecalc(String triggeredBy) {
        return localEngineBridge().runHgiBatchRecalc(triggeredBy);
    }

    public List<HgiBatchRecalcLog> getRecentLogs() {
        return localEngineBridge().getRecentHgiBatchLogs();
    }

    private LocalEngineBridge localEngineBridge() {
        return localEngineBridgeProvider.getObject();
    }
}
