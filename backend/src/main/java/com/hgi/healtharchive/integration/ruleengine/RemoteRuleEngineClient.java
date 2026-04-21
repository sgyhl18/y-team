package com.hgi.healtharchive.integration.ruleengine;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.pathway.PathwayAssignmentResult;
import com.hgi.healtharchive.domain.pathway.TaskGenerationResult;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.http.client.SimpleClientHttpRequestFactory;

import java.net.SocketTimeoutException;
import java.util.Map;
import java.util.Set;

@Component("remoteRuleEngineClient")
@RequiredArgsConstructor
@ConditionalOnProperty(prefix = "hgi.rule-engine", name = "mode", havingValue = "remote")
public class RemoteRuleEngineClient implements RuleEngineClient {

    private final RuleEngineModeProperties properties;
    private final ObjectMapper objectMapper;

    @Override
    public Map<String, Object> runFull(String personaKey, RuleEngineRequestContext context) {
        JsonNode response = post("/internal/rule-engine/pipeline/{personaKey}/run-full", personaKey, context);
        return objectMapper.convertValue(response, Map.class);
    }

    @Override
    public Map<String, Boolean> evaluateIdentity(String personaKey, RuleEngineRequestContext context) {
        JsonNode response = post("/internal/rule-engine/cfe/{personaKey}/evaluate-identity", personaKey, context);
        return objectMapper.convertValue(response.path("features"), Map.class);
    }

    @Override
    public Map<String, Boolean> evaluateClinical(String personaKey, RuleEngineRequestContext context) {
        JsonNode response = post("/internal/rule-engine/cfe/{personaKey}/evaluate-clinical", personaKey, context);
        return objectMapper.convertValue(response.path("clinicalFeatures"), Map.class);
    }

    @Override
    public Set<String> getPresentDiseases(String personaKey, RuleEngineRequestContext context) {
        JsonNode response = get("/internal/rule-engine/cfe/{personaKey}/identity", personaKey, context);
        return objectMapper.convertValue(response.path("present"), Set.class);
    }

    @Override
    public RuleEngineStratificationResult stratify(String personaKey, RuleEngineRequestContext context) {
        JsonNode response = post("/internal/rule-engine/stratification/{personaKey}/evaluate", personaKey, context);
        return objectMapper.convertValue(response, RuleEngineStratificationResult.class);
    }

    @Override
    public Map<String, Object> evaluateCareGap(String personaKey, RuleEngineRequestContext context) {
        JsonNode response = post("/internal/rule-engine/caregap/{personaKey}/evaluate", personaKey, context);
        return objectMapper.convertValue(response, Map.class);
    }

    @Override
    public Map<String, Object> autoCloseForPersona(String personaKey, RuleEngineRequestContext context) {
        JsonNode response = post("/internal/rule-engine/caregap/{personaKey}/auto-close", personaKey, context);
        return objectMapper.convertValue(response, Map.class);
    }

    @Override
    public PathwayAssignmentResult assignPathway(String personaKey, RuleEngineRequestContext context) {
        JsonNode response = post("/internal/rule-engine/pathway/{personaKey}/assign", personaKey, context);
        return objectMapper.convertValue(response, PathwayAssignmentResult.class);
    }

    @Override
    public TaskGenerationResult generateTasks(String personaKey, RuleEngineRequestContext context) {
        JsonNode response = post("/internal/rule-engine/tasks/{personaKey}/generate", personaKey, context);
        return objectMapper.convertValue(response, TaskGenerationResult.class);
    }

    @Override
    public Map<String, Object> recalculateHgi(String personaKey, RuleEngineRequestContext context) {
        JsonNode response = post("/internal/rule-engine/hgi/{personaKey}/recalculate", personaKey, context);
        return objectMapper.convertValue(response, Map.class);
    }

    private JsonNode post(String pathTemplate, String personaKey, RuleEngineRequestContext context) {
        try {
            return client(context)
                    .post()
                    .uri(pathTemplate, personaKey)
                    .retrieve()
                    .body(JsonNode.class);
        } catch (HttpClientErrorException.Unauthorized | HttpClientErrorException.Forbidden ex) {
            throw RuleEngineRemoteException.authFailed("Remote rule-engine POST auth failed for " + pathTemplate, ex);
        } catch (HttpClientErrorException ex) {
            throw RuleEngineRemoteException.upstream4xx(ex.getStatusCode().value(), "Remote rule-engine POST failed for " + pathTemplate, ex);
        } catch (HttpServerErrorException ex) {
            throw RuleEngineRemoteException.upstream5xx(ex.getStatusCode().value(), "Remote rule-engine POST failed for " + pathTemplate, ex);
        } catch (ResourceAccessException ex) {
            throw classifyAccessFailure("Remote rule-engine POST failed for " + pathTemplate, ex);
        } catch (Exception ex) {
            throw RuleEngineRemoteException.upstream5xx(500, "Remote rule-engine POST failed for " + pathTemplate, ex);
        }
    }

    private JsonNode get(String pathTemplate, String personaKey, RuleEngineRequestContext context) {
        try {
            return client(context)
                    .get()
                    .uri(pathTemplate, personaKey)
                    .retrieve()
                    .body(JsonNode.class);
        } catch (HttpClientErrorException.Unauthorized | HttpClientErrorException.Forbidden ex) {
            throw RuleEngineRemoteException.authFailed("Remote rule-engine GET auth failed for " + pathTemplate, ex);
        } catch (HttpClientErrorException ex) {
            throw RuleEngineRemoteException.upstream4xx(ex.getStatusCode().value(), "Remote rule-engine GET failed for " + pathTemplate, ex);
        } catch (HttpServerErrorException ex) {
            throw RuleEngineRemoteException.upstream5xx(ex.getStatusCode().value(), "Remote rule-engine GET failed for " + pathTemplate, ex);
        } catch (ResourceAccessException ex) {
            throw classifyAccessFailure("Remote rule-engine GET failed for " + pathTemplate, ex);
        } catch (Exception ex) {
            throw RuleEngineRemoteException.upstream5xx(500, "Remote rule-engine GET failed for " + pathTemplate, ex);
        }
    }

    private RestClient client(RuleEngineRequestContext context) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(properties.getConnectTimeoutMs());
        requestFactory.setReadTimeout(properties.getReadTimeoutMs());
        return RestClient.builder()
                .baseUrl(properties.getBaseUrl())
                .requestFactory(requestFactory)
                .defaultHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .defaultHeader("X-Internal-Api-Key", properties.getApiKey())
                .defaultHeader("X-Request-Id", context.requestId())
                .defaultHeader("X-Trace-Id", context.traceId())
                .defaultHeader("X-Rule-Version", context.ruleVersion())
                .defaultHeader("X-Operator", context.operator())
                .build();
    }

    private RuleEngineRemoteException classifyAccessFailure(String message, ResourceAccessException ex) {
        Throwable root = ex;
        while (root.getCause() != null) {
            root = root.getCause();
        }
        if (root instanceof SocketTimeoutException) {
            return RuleEngineRemoteException.timeout(message, ex);
        }
        return RuleEngineRemoteException.unavailable(message, ex);
    }
}
