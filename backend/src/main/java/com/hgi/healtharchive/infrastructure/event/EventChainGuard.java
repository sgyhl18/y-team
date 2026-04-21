package com.hgi.healtharchive.infrastructure.event;

import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

public final class EventChainGuard {

    private static final ThreadLocal<Set<String>> PROCESSED = ThreadLocal.withInitial(HashSet::new);
    private static final ThreadLocal<Map<String, Integer>> DEPTH = ThreadLocal.withInitial(HashMap::new);

    private EventChainGuard() {
    }

    public static void enter(String chainId) {
        Map<String, Integer> depth = DEPTH.get();
        depth.put(chainId, depth.getOrDefault(chainId, 0) + 1);
    }

    public static void exit(String chainId) {
        Map<String, Integer> depth = DEPTH.get();
        Integer current = depth.get(chainId);
        if (current == null) {
            return;
        }
        if (current <= 1) {
            depth.remove(chainId);
        } else {
            depth.put(chainId, current - 1);
        }
        if (depth.isEmpty()) {
            DEPTH.remove();
            PROCESSED.remove();
        }
    }

    public static boolean alreadyProcessed(String chainId, String eventType) {
        String key = chainId + ":" + eventType;
        return !PROCESSED.get().add(key);
    }
}
