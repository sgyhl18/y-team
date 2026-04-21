CREATE TABLE messages (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    conversation_key VARCHAR(100) NOT NULL,
    sender_type VARCHAR(10) NOT NULL,
    sender_key VARCHAR(50) NOT NULL,
    receiver_key VARCHAR(50) NOT NULL,
    message_type VARCHAR(20) NOT NULL DEFAULT 'TEXT',
    content TEXT NOT NULL,
    task_id BIGINT,
    status VARCHAR(20) NOT NULL DEFAULT 'SENT',
    read_at DATETIME,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_messages_conv ON messages(conversation_key, created_at);
CREATE INDEX idx_messages_receiver ON messages(receiver_key, status);
