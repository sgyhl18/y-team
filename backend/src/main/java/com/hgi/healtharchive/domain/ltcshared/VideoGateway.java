package com.hgi.healtharchive.domain.ltcshared;

/**
 * 视频接入抽象（评估人员↔专员实时视频通话）。
 * Mock: 返回假 roomId/token；Real: TRTC / Agora SDK。
 */
public interface VideoGateway {

    /** 创建视频房间，返回 roomId。 */
    String createRoom(String sessionCode);

    /** 生成加入房间的 token（每个参与者独立 token）。 */
    String generateJoinToken(String roomId, String userId);

    /** 关闭房间并触发录制归档。 */
    void closeRoom(String roomId);

    /** 查询房间状态。 */
    RoomStatus getRoomStatus(String roomId);

    /**
     * 房间状态。
     */
    enum RoomStatus {
        /** 等待中。 */
        WAITING,
        /** 直播中。 */
        LIVE,
        /** 已结束。 */
        ENDED,
        /** 未找到。 */
        NOT_FOUND
    }
}
