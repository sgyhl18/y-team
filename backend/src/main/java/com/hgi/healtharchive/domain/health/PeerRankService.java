package com.hgi.healtharchive.domain.health;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PeerRankService {

    private final HealthProfileRepository healthProfileRepository;
    private final HgiScoreRepository hgiScoreRepository;
    private final PeerRankSnapshotRepository peerRankSnapshotRepository;
    private final ObjectMapper objectMapper;

    @Cacheable(value = "peer-rank", key = "#personaKey")
    public Map<String, Object> getPeerRank(String personaKey) {
        HealthProfile profile = healthProfileRepository.findByPersonaKey(personaKey)
                .orElseThrow(() -> new IllegalArgumentException("persona not found: " + personaKey));
        String bucketCode = buildBucketCode(profile);
        PeerRankSnapshot snapshot = peerRankSnapshotRepository.findById(bucketCode)
                .orElseGet(() -> aggregateBucketSnapshot(bucketCode));
        int latestScore = hgiScoreRepository.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey)
                .map(score -> score.getTotalScore())
                .orElse(0);
        int percentile = calculatePercentile(latestScore, snapshot.getHgiDistributionJson());
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("bucketCode", bucketCode);
        result.put("percentile", percentile);
        result.put("sampleSize", snapshot.getSampleSize());
        result.put("updatedAt", snapshot.getUpdatedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));
        result.put("sampleInsufficient", snapshot.getSampleSize() < 50);
        return result;
    }

    String buildBucketCode(HealthProfile profile) {
        String gender = profile.getGender() == null ? "M" : profile.getGender().toUpperCase();
        int age = profile.getBirthDate() == null ? 25 : Period.between(profile.getBirthDate(), LocalDate.now()).getYears();
        String ageGroup;
        if (age <= 14) ageGroup = "5-14";
        else if (age <= 24) ageGroup = "15-24";
        else if (age <= 44) ageGroup = "25-44";
        else if (age <= 59) ageGroup = "45-59";
        else if (age <= 74) ageGroup = "60-74";
        else ageGroup = "75+";
        return gender + "_" + ageGroup;
    }

    int calculatePercentile(int userValue, String json) {
        try {
            Map<String, List<Integer>> distribution = objectMapper.readValue(json, new TypeReference<>() {});
            List<Integer> bins = distribution.getOrDefault("bins", List.of());
            List<Integer> counts = distribution.getOrDefault("counts", List.of());
            int total = counts.stream().mapToInt(Integer::intValue).sum();
            if (total == 0) return 0;
            int cumulative = 0;
            for (int i = 0; i < Math.min(bins.size(), counts.size()); i++) {
                cumulative += counts.get(i);
                if (userValue <= bins.get(i)) {
                    return (int) Math.round(cumulative * 100.0 / total);
                }
            }
            return 100;
        } catch (Exception e) {
            return 0;
        }
    }

    @Transactional
    public void aggregateAllBuckets() {
        List<String> bucketCodes = List.of(
                "M_5-14", "M_15-24", "M_25-44", "M_45-59", "M_60-74", "M_75+",
                "F_5-14", "F_15-24", "F_25-44", "F_45-59", "F_60-74", "F_75+");
        bucketCodes.forEach(this::aggregateBucketSnapshot);
    }

    @Transactional
    public PeerRankSnapshot aggregateBucketSnapshot(String bucketCode) {
        List<Integer> scores = loadLatestScoresForBucket(bucketCode);
        PeerRankSnapshot snapshot = PeerRankSnapshot.builder()
                .bucketCode(bucketCode)
                .sampleSize(scores.size())
                .hgiP10(percentile(scores, 10))
                .hgiP25(percentile(scores, 25))
                .hgiP50(percentile(scores, 50))
                .hgiP75(percentile(scores, 75))
                .hgiP90(percentile(scores, 90))
                .hgiDistributionJson(buildDistribution(scores))
                .updatedAt(LocalDateTime.now())
                .build();
        return peerRankSnapshotRepository.save(snapshot);
    }

    private List<Integer> loadLatestScoresForBucket(String bucketCode) {
        return healthProfileRepository.findAllByOrderByIdAsc().stream()
                .filter(profile -> bucketCode.equals(buildBucketCode(profile)))
                .map(HealthProfile::getPersonaKey)
                .map(personaKey -> hgiScoreRepository.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey)
                        .map(score -> score.getTotalScore())
                        .orElse(null))
                .filter(score -> score != null)
                .sorted()
                .collect(Collectors.toCollection(ArrayList::new));
    }

    private int percentile(List<Integer> sortedScores, int pct) {
        if (sortedScores.isEmpty()) {
            return 0;
        }
        int index = (int) Math.ceil((pct / 100.0) * sortedScores.size()) - 1;
        index = Math.max(0, Math.min(index, sortedScores.size() - 1));
        return sortedScores.get(index);
    }

    private String buildDistribution(List<Integer> scores) {
        try {
            List<Integer> bins = List.of(30, 40, 50, 60, 70, 80, 90, 100);
            List<Integer> counts = new ArrayList<>();
            int previous = Integer.MIN_VALUE;
            for (Integer bin : bins) {
                final int lowerBound = previous;
                final int upperBound = bin;
                int count = (int) scores.stream()
                        .filter(score -> score > lowerBound && score <= upperBound)
                        .count();
                counts.add(count);
                previous = bin;
            }
            return objectMapper.writeValueAsString(Map.of("bins", bins, "counts", counts));
        } catch (Exception e) {
            throw new IllegalStateException("Failed to serialize peer-rank distribution", e);
        }
    }
}
