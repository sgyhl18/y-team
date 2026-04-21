package com.hgi.healtharchive.domain.profile;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface HealthProfileRepository extends JpaRepository<HealthProfile, Long> {
    Optional<HealthProfile> findByPersonaKey(String personaKey);
    Optional<HealthProfile> findByPhone(String phone);
    Optional<HealthProfile> findFirstByNameAndPersonaKeyStartingWithOrderByIdAsc(String name, String prefix);
    Optional<HealthProfile> findFirstByNameOrderByIdAsc(String name);
    List<HealthProfile> findAllByOrderByIdAsc();
    List<HealthProfile> findByPersonaKeyStartingWithOrderByIdAsc(String prefix);
    long countByDoctorKey(String doctorKey);
    List<HealthProfile> findByDoctorKey(String doctorKey);
    Page<HealthProfile> findByDoctorKeyOrderByIdAsc(String doctorKey, Pageable pageable);
    List<HealthProfile> findByDoctorName(String doctorName);
    List<HealthProfile> findByTeamName(String teamName);
    List<HealthProfile> findByIsLtcEligibleTrue();

    @Query("""
        select p from HealthProfile p
        where p.doctorKey = :doctorKey
          and (
            :keyword is null or :keyword = '' or
            p.name like concat('%', :keyword, '%') or
            p.personaKey like concat('%', :keyword, '%')
          )
        order by p.id asc
        """)
    Page<HealthProfile> searchDoctorResidents(String doctorKey, String keyword, Pageable pageable);

    @Query("select p.personaKey from HealthProfile p order by p.id asc")
    List<String> findAllPersonaKeys();
}
