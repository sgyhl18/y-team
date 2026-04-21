package com.hgi.healtharchive.domain.ltcshared;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Mock 视频网关：内存管理房间状态，生成假 token。
 * 前端使用预录制测试视频，不依赖真实 SDK。
 */
@Component
@ConditionalOnProperty(
        name = "ltc.gateway.video.mode",
        havingValue = "mock",
        matchIfMissing = true
)
public class MockVideoGateway implements VideoGateway {

    /** 日志记录器。 */
    private static final Logger log = LoggerFactory.getLogger(MockVideoGateway.class);
    /** 内存房间状态。 */
    private final Map<String, RoomStatus> rooms = new ConcurrentHashMap<>();

    @Override
    public String createRoom(String sessionCode) {
        String roomId = "mock-room-" + UUID.randomUUID().toString().substring(0, 8);
        rooms.put(roomId, RoomStatus.LIVE);
        log.info("[MockVideoGateway] created room {} for session {}", roomId, sessionCode);
        return roomId;
    }

    @Override
    public String generateJoinToken(String roomId, String userId) {
        String token = "mock-token-" + userId + "-" + roomId;
        log.info("[MockVideoGateway] join token for user {} in room {}", userId, roomId);
        return token;
    }

    @Override
    public void closeRoom(String roomId) {
        rooms.put(roomId, RoomStatus.ENDED);
        log.info("[MockVideoGateway] closed room {}", roomId);
    }

    @Override
    public RoomStatus getRoomStatus(String roomId) {
        return rooms.getOrDefault(roomId, RoomStatus.NOT_FOUND);
    }
}
