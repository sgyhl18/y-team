CREATE TABLE rule_package (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    package_code VARCHAR(32) NOT NULL,
    package_name VARCHAR(128) NOT NULL,
    description VARCHAR(500),
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_rule_package_code UNIQUE (package_code)
);

CREATE TABLE rule_package_version (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    package_id BIGINT NOT NULL,
    version_code VARCHAR(64) NOT NULL,
    version_label VARCHAR(128),
    version_notes VARCHAR(1000),
    source_type VARCHAR(32) NOT NULL,
    artifact_ref VARCHAR(255),
    status VARCHAR(32) NOT NULL,
    created_by VARCHAR(64),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_rule_package_version_package FOREIGN KEY (package_id) REFERENCES rule_package(id),
    CONSTRAINT uk_rule_package_version UNIQUE (package_id, version_code)
);

CREATE TABLE rule_release_record (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    package_id BIGINT NOT NULL,
    from_version_id BIGINT,
    to_version_id BIGINT NOT NULL,
    release_action VARCHAR(32) NOT NULL,
    environment VARCHAR(32) NOT NULL,
    scope_type VARCHAR(32) NOT NULL,
    scope_key VARCHAR(64) NOT NULL,
    request_id VARCHAR(64) NOT NULL,
    released_by VARCHAR(64),
    release_note VARCHAR(1000),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_rule_release_record_package FOREIGN KEY (package_id) REFERENCES rule_package(id),
    CONSTRAINT fk_rule_release_record_from_version FOREIGN KEY (from_version_id) REFERENCES rule_package_version(id),
    CONSTRAINT fk_rule_release_record_to_version FOREIGN KEY (to_version_id) REFERENCES rule_package_version(id)
);

CREATE TABLE rule_active_release (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    package_id BIGINT NOT NULL,
    environment VARCHAR(32) NOT NULL,
    scope_type VARCHAR(32) NOT NULL,
    scope_key VARCHAR(64) NOT NULL,
    version_id BIGINT NOT NULL,
    updated_by VARCHAR(64),
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_rule_active_release_package FOREIGN KEY (package_id) REFERENCES rule_package(id),
    CONSTRAINT fk_rule_active_release_version FOREIGN KEY (version_id) REFERENCES rule_package_version(id),
    CONSTRAINT uk_rule_active_release_scope UNIQUE (package_id, environment, scope_type, scope_key)
);

CREATE INDEX idx_rule_package_version_package_created ON rule_package_version(package_id, created_at);
CREATE INDEX idx_rule_release_record_package_created ON rule_release_record(package_id, created_at);
