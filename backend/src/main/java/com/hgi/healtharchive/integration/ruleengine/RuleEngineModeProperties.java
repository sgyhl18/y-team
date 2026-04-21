package com.hgi.healtharchive.integration.ruleengine;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "hgi.rule-engine")
public class RuleEngineModeProperties {

    private String mode = "local";
    private String baseUrl = "http://127.0.0.1:8090";
    private String apiKey = "change-me";
    private int connectTimeoutMs = 2_000;
    private int readTimeoutMs = 10_000;

    public String getMode() {
        return mode;
    }

    public void setMode(String mode) {
        this.mode = mode;
    }

    public String getBaseUrl() {
        return baseUrl;
    }

    public void setBaseUrl(String baseUrl) {
        this.baseUrl = baseUrl;
    }

    public String getApiKey() {
        return apiKey;
    }

    public void setApiKey(String apiKey) {
        this.apiKey = apiKey;
    }

    public int getConnectTimeoutMs() {
        return connectTimeoutMs;
    }

    public void setConnectTimeoutMs(int connectTimeoutMs) {
        this.connectTimeoutMs = connectTimeoutMs;
    }

    public int getReadTimeoutMs() {
        return readTimeoutMs;
    }

    public void setReadTimeoutMs(int readTimeoutMs) {
        this.readTimeoutMs = readTimeoutMs;
    }

    public boolean isRemote() {
        return "remote".equalsIgnoreCase(mode);
    }

    public boolean isLocal() {
        return "local".equalsIgnoreCase(mode);
    }
}
