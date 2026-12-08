package com.example.runkk.safety;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReportRepository extends JpaRepository<Report, Long> {

    boolean existsByReporterMemberIdAndTargetTypeAndTargetIdAndStatus(Long reporterId, Report.TargetType targetType,
            Long targetId, Report.Status status);

    /** 서로 다른 사람 min명 이상에게 신고된 대상 번호들 (운영자가 "문제없음"으로 돌려놓은 신고는 빼요) */
    @Query("""
            select r.targetId from Report r
            where r.targetType = :type and r.status <> :rejected
            group by r.targetId
            having count(distinct r.reporter.memberId) >= :min
            """)
    List<Long> findTargetsReportedBy(@Param("type") Report.TargetType type, @Param("rejected") Report.Status rejected,
            @Param("min") long min);
}
