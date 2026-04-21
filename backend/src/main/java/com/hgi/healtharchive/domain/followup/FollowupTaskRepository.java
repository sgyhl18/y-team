package com.hgi.healtharchive.domain.followup;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface FollowupTaskRepository extends JpaRepository<FollowupTask, Long> {
    List<FollowupTask> findByDoctorKeyOrderByDueDateAsc(String doctorKey);
    List<FollowupTask> findByDoctorKeyAndStatusOrderByDueDateAsc(String doctorKey, String status);
    Page<FollowupTask> findByDoctorKeyOrderByDueDateAsc(String doctorKey, Pageable pageable);
    Page<FollowupTask> findByDoctorKeyAndStatusOrderByDueDateAsc(String doctorKey, String status, Pageable pageable);
    List<FollowupTask> findByDoctorKeyAndPushToPatientTrueOrderByCreatedAtDesc(String doctorKey);
    List<FollowupTask> findByPatientKeyAndDiseaseNameOrderByDueDateDesc(String patientKey, String diseaseName);
    List<FollowupTask> findByDoctorKeyAndAnswerJsonIsNotNullOrderByCreatedAtDesc(String doctorKey);
    List<FollowupTask> findByPatientKeyAndAnswerJsonIsNotNullOrderByCreatedAtDesc(String patientKey);
    long countByDoctorKey(String doctorKey);
    long countByStatus(String status);
    long countByDoctorKeyAndStatus(String doctorKey, String status);
    long countByDueDateBeforeAndStatusIn(LocalDate date, List<String> statuses);
    long countByDoctorKeyAndDueDateBeforeAndStatusIn(String doctorKey, LocalDate date, List<String> statuses);
    long countByDoctorKeyAndDueDateAndStatus(String doctorKey, LocalDate date, String status);

    @Query("""
        select count(distinct t.doctorKey)
        from FollowupTask t
        where t.doctorKey is not null
          and t.doctorKey <> ''
          and t.dueDate = :date
        """)
    long countDistinctDoctorKeysByDueDate(@Param("date") LocalDate date);

    @Query("""
        select count(t)
        from FollowupTask t
        where t.doctorKey = :doctorKey
          and t.status = 'completed'
          and t.lastVisitDate is not null
          and t.dueDate is not null
          and t.lastVisitDate <= t.dueDate
        """)
    long countTimelyCompletedByDoctorKey(String doctorKey);

    java.util.Optional<FollowupTask> findTop1ByPatientKeyAndStatusOrderByLastVisitDateDesc(String patientKey, String status);

    List<FollowupTask> findByPatientKeyAndStatusOrderByDueDateAsc(String patientKey, String status);
    List<FollowupTask> findByPatientKeyAndStatusAndDueDateBetweenOrderByDueDateAsc(String patientKey, String status, LocalDate from, LocalDate to);
    List<FollowupTask> findByCareGapInstanceId(Long careGapInstanceId);
    List<FollowupTask> findByStatusInAndDueDateBefore(List<String> statuses, LocalDate date);

    /**
     * BUG-10 auto-close 支持：FORM_FIELD_PRESENT 判断该 persona 最近 N 天内
     * 有没有完成对应 template 的 followup 任务。
     */
    boolean existsByPatientKeyAndTemplateNameAndStatusAndCreatedAtAfter(
            String patientKey, String templateName, String status, java.time.LocalDateTime cutoff);
}
