package com.hgi.healtharchive.domain.referralcenter;

import com.hgi.healtharchive.domain.crossend.Referral;
import com.hgi.healtharchive.domain.followup.FollowupTask;
import com.hgi.healtharchive.domain.followup.FollowupTaskRepository;
import com.hgi.healtharchive.domain.followup.SystemNotificationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * V2.2 规则 11: 专科完成后家医接续"有条件自动派单"测试。
 *
 * 三条触发条件（任一满足即派单）：
 *   a) service_directory.return_to_primary_required = true
 *   b) referral.followup_required = true（家医发起时勾选）
 *   c) referral.gp_followup_scheduled = true（协调员 markSpecialistDone 勾选）
 *
 * 不触发场景：
 *   - 三条都为 false → 仅信息回传，不派单（专科持续管理路径）
 *   - 已有 followup_task_id → 防重入，跳过
 */
@ExtendWith(MockitoExtension.class)
class FollowupAutoCreateServiceTest {

    @Mock private ServiceDirectoryRepository serviceDirectoryRepository;
    @Mock private FollowupTaskRepository followupTaskRepository;
    @Mock private SystemNotificationService notificationService;

    private FollowupAutoCreateService followupAutoCreateService;

    @BeforeEach
    void setUp() {
        followupAutoCreateService = new FollowupAutoCreateService(
                serviceDirectoryRepository,
                followupTaskRepository,
                notificationService
        );
    }

    @Test
    void createsFollowupWhenServiceReturnToPrimaryRequired() {
        Referral referral = referral(100L, "li_mother", "doc_main");
        referral.setTargetServiceId(1L);
        ServiceDirectory service = service(1L, true);

        when(serviceDirectoryRepository.findById(1L)).thenReturn(Optional.of(service));
        when(followupTaskRepository.save(any(FollowupTask.class))).thenAnswer(inv -> {
            FollowupTask t = inv.getArgument(0);
            t.setId(9001L);
            return t;
        });

        Optional<FollowupTask> result = followupAutoCreateService.evaluate(referral);

        assertTrue(result.isPresent());
        assertEquals(9001L, result.get().getId());
        assertEquals(9001L, referral.getFollowupTaskId());
        assertTrue(referral.getFollowupRequired());
        verify(followupTaskRepository, times(1)).save(any(FollowupTask.class));
        verify(notificationService, times(1)).notify(anyString(), anyString());
    }

    @Test
    void createsFollowupWhenReferralFollowupRequiredSetByDoctor() {
        // 家医发起转诊时勾了"需要基层接续"
        Referral referral = referral(101L, "li_father", "doc_main");
        referral.setFollowupRequired(true);

        when(followupTaskRepository.save(any(FollowupTask.class))).thenAnswer(inv -> {
            FollowupTask t = inv.getArgument(0);
            t.setId(9002L);
            return t;
        });

        Optional<FollowupTask> result = followupAutoCreateService.evaluate(referral);

        assertTrue(result.isPresent());
        assertEquals(9002L, referral.getFollowupTaskId());
        verify(followupTaskRepository, times(1)).save(any(FollowupTask.class));
    }

    @Test
    void createsFollowupWhenCoordinatorMarksGpFollowupScheduled() {
        // 协调员在 markSpecialistDone 勾选了 gp_followup_scheduled
        Referral referral = referral(102L, "li_main", "doc_main");
        referral.setGpFollowupScheduled(true);

        when(followupTaskRepository.save(any(FollowupTask.class))).thenAnswer(inv -> {
            FollowupTask t = inv.getArgument(0);
            t.setId(9003L);
            return t;
        });

        Optional<FollowupTask> result = followupAutoCreateService.evaluate(referral);

        assertTrue(result.isPresent());
        verify(followupTaskRepository, times(1)).save(any(FollowupTask.class));
    }

    @Test
    void doesNotCreateFollowupWhenAllThreeTriggersAreFalse() {
        // 专科持续管理路径：不派单，仅信息回传
        Referral referral = referral(103L, "li_wife", "doc_main");
        referral.setTargetServiceId(2L);
        ServiceDirectory service = service(2L, false); // return_to_primary_required = false

        when(serviceDirectoryRepository.findById(2L)).thenReturn(Optional.of(service));

        Optional<FollowupTask> result = followupAutoCreateService.evaluate(referral);

        assertFalse(result.isPresent());
        assertNull(referral.getFollowupTaskId());
        verify(followupTaskRepository, never()).save(any(FollowupTask.class));
        verify(notificationService, never()).notify(anyString(), anyString());
    }

    @Test
    void skipsEvaluationWhenReferralAlreadyHasFollowupTaskId() {
        // 防重入：已经派过单就不再派
        Referral referral = referral(104L, "li_child", "doc_main");
        referral.setFollowupTaskId(5555L);
        referral.setFollowupRequired(true);
        referral.setGpFollowupScheduled(true); // 即使触发条件满足也应 skip

        Optional<FollowupTask> result = followupAutoCreateService.evaluate(referral);

        assertFalse(result.isPresent());
        verify(followupTaskRepository, never()).save(any(FollowupTask.class));
    }

    @Test
    void createdFollowupTaskHasSevenDayDueDateAndCorrectMetadata() {
        // V2.2 规则 11 SLA: 7 天内基层随访
        Referral referral = referral(105L, "li_mother", "doc_main");
        referral.setTargetDepartment("内分泌科");
        referral.setFollowupRequired(true);

        when(followupTaskRepository.save(any(FollowupTask.class))).thenAnswer(inv -> {
            FollowupTask t = inv.getArgument(0);
            t.setId(9005L);
            return t;
        });

        Optional<FollowupTask> result = followupAutoCreateService.evaluate(referral);

        assertTrue(result.isPresent());
        FollowupTask task = result.get();
        assertEquals("li_mother", task.getPatientKey());
        assertEquals("doc_main", task.getDoctorKey());
        assertEquals(LocalDate.now().plusDays(7), task.getDueDate());
        assertEquals("黄", task.getTaskType());
        assertEquals("pending", task.getStatus());
        assertEquals("V2.2 规则11 自动派单", task.getTriggerSource());
        assertNotNull(task.getTaskNo());
        assertTrue(task.getTaskNo().startsWith("F"));
        assertEquals(105L, task.getSourceTraceId()); // 反向溯源到 referral
    }

    @Test
    void doesNotCreateWhenServiceNotFoundAndOtherTriggersFalse() {
        // target_service_id 指向的服务不存在 + 其他触发条件都 false → 不派单
        Referral referral = referral(106L, "li_main", "doc_main");
        referral.setTargetServiceId(999L);

        when(serviceDirectoryRepository.findById(999L)).thenReturn(Optional.empty());

        Optional<FollowupTask> result = followupAutoCreateService.evaluate(referral);

        assertFalse(result.isPresent());
        verify(followupTaskRepository, never()).save(any(FollowupTask.class));
    }

    @Test
    void servicePresentButReturnToPrimaryFalseStillAllowsOtherTriggers() {
        // 服务存在但 return_to_primary_required = false，但家医手工勾了 followup_required → 仍派单
        Referral referral = referral(107L, "li_father", "doc_main");
        referral.setTargetServiceId(3L);
        referral.setFollowupRequired(true); // 家医手工勾选，优先级独立
        ServiceDirectory service = service(3L, false);

        when(serviceDirectoryRepository.findById(3L)).thenReturn(Optional.of(service));
        when(followupTaskRepository.save(any(FollowupTask.class))).thenAnswer(inv -> {
            FollowupTask t = inv.getArgument(0);
            t.setId(9007L);
            return t;
        });

        Optional<FollowupTask> result = followupAutoCreateService.evaluate(referral);

        assertTrue(result.isPresent());
    }

    // ─── helpers ──────────────────────────────────────────────

    private Referral referral(Long id, String patientKey, String doctorKey) {
        Referral r = new Referral();
        r.setId(id);
        r.setReferralNo("R" + id);
        r.setPatientKey(patientKey);
        r.setDoctorKey(doctorKey);
        // 默认三触发条件都 false
        r.setFollowupRequired(false);
        r.setGpFollowupScheduled(false);
        return r;
    }

    private ServiceDirectory service(Long id, boolean returnToPrimaryRequired) {
        ServiceDirectory s = new ServiceDirectory();
        s.setId(id);
        s.setServiceCode("SVC_" + id);
        s.setServiceName("Test Service " + id);
        s.setDepartment("测试科");
        s.setReturnToPrimaryRequired(returnToPrimaryRequired);
        s.setIsActive(true);
        return s;
    }
}
