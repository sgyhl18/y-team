package com.hgi.healtharchive.architecture;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

/**
 * 天津 LTC 包隔离规则。
 */
@AnalyzeClasses(
        packages = "com.hgi.healtharchive",
        importOptions = ImportOption.DoNotIncludeTests.class
)
public class LtcPackageIsolationTest {

    @ArchTest
    static final ArchRule ltcNewPackagesShouldNotDependOnNonLtcDomain = noClasses()
            .that().resideInAnyPackage(
                    "..ltcsupervision..", "..ltcvideo..", "..ltcarchive..",
                    "..ltcplan..", "..ltcinstitution..", "..ltcshared..")
            .should().dependOnClassesThat()
            .resideInAnyPackage(
                    "com.hgi.healtharchive.domain.health..",
                    "com.hgi.healtharchive.domain.profile..",
                    "com.hgi.healtharchive.domain.insurance..",
                    "com.hgi.healtharchive.domain.pathway..",
                    "com.hgi.healtharchive.domain.referralcenter..",
                    "com.hgi.healtharchive.domain.caregap..",
                    "com.hgi.healtharchive.domain.record..",
                    "com.hgi.healtharchive.domain.homevisit..",
                    "com.hgi.healtharchive.domain.kpi..",
                    "com.hgi.healtharchive.domain.followup..",
                    "com.hgi.healtharchive.domain.hgi..",
                    "com.hgi.healtharchive.domain.crossend..",
                    "com.hgi.healtharchive.domain.medical..",
                    "com.hgi.healtharchive.domain.task..",
                    "com.hgi.healtharchive.domain.workorder..")
            .as("新 LTC 包禁止依赖非 LTC 业务域");
}
