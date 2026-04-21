package com.hgi.healtharchive.integration.ruleengine;

import org.springframework.http.HttpStatus;

public class RuleEngineRemoteException extends RuntimeException {

    private final HttpStatus httpStatus;
    private final int errorCode;
    private final String userMessage;

    public RuleEngineRemoteException(HttpStatus httpStatus, int errorCode, String userMessage, String message) {
        super(message);
        this.httpStatus = httpStatus;
        this.errorCode = errorCode;
        this.userMessage = userMessage;
    }

    public RuleEngineRemoteException(HttpStatus httpStatus, int errorCode, String userMessage, String message, Throwable cause) {
        super(message, cause);
        this.httpStatus = httpStatus;
        this.errorCode = errorCode;
        this.userMessage = userMessage;
    }

    public HttpStatus getHttpStatus() {
        return httpStatus;
    }

    public int getErrorCode() {
        return errorCode;
    }

    public String getUserMessage() {
        return userMessage;
    }

    public static RuleEngineRemoteException unavailable(String message, Throwable cause) {
        return new RuleEngineRemoteException(
                HttpStatus.SERVICE_UNAVAILABLE,
                5031,
                "Trusted-zone rule-engine service is unavailable",
                message,
                cause);
    }

    public static RuleEngineRemoteException timeout(String message, Throwable cause) {
        return new RuleEngineRemoteException(
                HttpStatus.GATEWAY_TIMEOUT,
                5041,
                "Trusted-zone rule-engine request timed out",
                message,
                cause);
    }

    public static RuleEngineRemoteException authFailed(String message, Throwable cause) {
        return new RuleEngineRemoteException(
                HttpStatus.BAD_GATEWAY,
                5021,
                "Trusted-zone rule-engine authentication failed",
                message,
                cause);
    }

    public static RuleEngineRemoteException upstream4xx(int statusCode, String message, Throwable cause) {
        return new RuleEngineRemoteException(
                HttpStatus.BAD_GATEWAY,
                5022,
                "Trusted-zone rule-engine rejected the request",
                message + " (upstream=" + statusCode + ")",
                cause);
    }

    public static RuleEngineRemoteException upstream5xx(int statusCode, String message, Throwable cause) {
        return new RuleEngineRemoteException(
                HttpStatus.BAD_GATEWAY,
                5023,
                "Trusted-zone rule-engine failed internally",
                message + " (upstream=" + statusCode + ")",
                cause);
    }
}
