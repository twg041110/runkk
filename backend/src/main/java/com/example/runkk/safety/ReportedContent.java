package com.example.runkk.safety;

import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Component;

/**
 * 신고가 많이 쌓인 글 · 댓글 · 코스 후기를 자동으로 가려요.
 * 서로 다른 사람 4명에게 신고되면 목록에서 빠지고, 글은 쓴 사람 말고는 열 수 없어요 (2026-12-08 결정).
 * 지우는 게 아니라 안 보여 주는 거라서, 운영자가 DB에서 그 신고들의 status를 REJECTED로 바꾸면 다시 보여요.
 * 회원 신고(MEMBER)는 자동으로 가리지 않아요 (몇 명이 짜고 한 사람을 없앨 수 있어서).
 */
@Component
public class ReportedContent {

    /** 이만큼의 사람에게 신고되면 가려요 */
    public static final int HIDE_AT = 4;

    private final ReportRepository reports;

    public ReportedContent(ReportRepository reports) {
        this.reports = reports;
    }

    /** 가려진 대상 번호들. 'not in'에 빈 목록을 넣으면 DB마다 동작이 달라서, 없으면 없는 번호(-1) 하나를 넣어요 */
    public List<Long> hiddenIds(Report.TargetType type) {
        List<Long> ids = new ArrayList<>(reports.findTargetsReportedBy(type, Report.Status.REJECTED, HIDE_AT));
        if (ids.isEmpty()) {
            ids.add(-1L);
        }
        return ids;
    }

    public boolean isHidden(Report.TargetType type, Long targetId) {
        return hiddenIds(type).contains(targetId);
    }
}
