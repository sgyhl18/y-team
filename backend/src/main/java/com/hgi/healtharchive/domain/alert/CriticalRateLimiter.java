package com.hgi.healtharchive.domain.alert;

import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class CriticalRateLimiter {

    private final Map<String, List<Instant>> phoneCallLog = new ConcurrentHashMap<>();

    public synchronized boolean allowPhoneCall(String personaKey) {
        Instant cutoff = Instant.now().minusSeconds(3600);
        List<Instant> recent = new ArrayList<>(phoneCallLog.getOrDefault(personaKey, List.of()));
        recent.removeIf(ts -> ts.isBefore(cutoff));
        if (recent.size() >= 3) {
            phoneCallLog.put(personaKey, recent);
            return false;
        }
        recent.add(Instant.now());
        phoneCallLog.put(personaKey, recent);
        return true;
    }
}
