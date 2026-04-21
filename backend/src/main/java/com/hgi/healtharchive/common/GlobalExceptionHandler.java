package com.hgi.healtharchive.common;

import com.hgi.healtharchive.integration.ruleengine.RuleEngineRemoteException;
import com.hgi.healtharchive.security.MdcContextFilter;
import lombok.extern.slf4j.Slf4j;
import org.slf4j.MDC;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
@Slf4j
public class GlobalExceptionHandler {

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ApiResponse<Void> handleBadRequest(IllegalArgumentException ex) {
        return ApiResponse.error(400, ex.getMessage());
    }

    @ExceptionHandler(ConflictException.class)
    public ResponseEntity<ApiResponse<java.util.Map<String, Object>>> handleConflict(ConflictException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(new ApiResponse<>(409, ex.getMessage(), ex.getDetails()));
    }

    @ExceptionHandler(RuleEngineRemoteException.class)
    public ResponseEntity<ApiResponse<Void>> handleRuleEngineRemote(RuleEngineRemoteException ex) {
        log.warn("Rule-engine remote call failed: {}", ex.getMessage(), ex);
        return ResponseEntity.status(ex.getHttpStatus())
                .body(ApiResponse.error(ex.getErrorCode(), ex.getUserMessage()));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ApiResponse<Void>> handleResponseStatus(ResponseStatusException ex) {
        HttpStatus status = HttpStatus.resolve(ex.getStatusCode().value());
        HttpStatus resolved = status != null ? status : HttpStatus.INTERNAL_SERVER_ERROR;
        return ResponseEntity.status(resolved)
                .body(ApiResponse.error(resolved.value(), ex.getReason() != null ? ex.getReason() : resolved.getReasonPhrase()));
    }

    @ExceptionHandler(RuntimeException.class)
    @ResponseStatus(HttpStatus.INTERNAL_SERVER_ERROR)
    public ApiResponse<Void> handleRuntime(RuntimeException ex) {
        String requestId = MDC.get(MdcContextFilter.MDC_REQUEST_ID);
        log.error("Unhandled exception: requestId={}", requestId, ex);
        return ApiResponse.error(500, "Internal server error" + (requestId != null ? " (requestId=" + requestId + ")" : ""));
    }
}
