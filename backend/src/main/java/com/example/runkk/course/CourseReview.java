package com.example.runkk.course;

import java.time.LocalDateTime;

import org.hibernate.annotations.CreationTimestamp;

import com.example.runkk.member.Member;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** 코스 후기 (ERD: course_review). 별점 1~5 */
@Entity
@Table(name = "course_review")
@Getter
@Setter
@NoArgsConstructor
public class CourseReview {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long reviewId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "course_id")
    private Course course;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "member_id")
    private Member member;

    @Column(nullable = false)
    private Integer rating;

    @Column(length = 1000)
    private String content;

    /** 좋았던 점 (여러 개). GoodPoint 이름을 쉼표로 이어 저장한다 (예: "LIGHTS,SCENERY"). 없으면 null */
    @Column(length = 200)
    private String goodPoints;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    /** 후기의 "어떤 점이 좋았나요?" 고르기 (앱 화면 글자는 앱이 붙인다) */
    public enum GoodPoint {
        LIGHTS, // 가로등이 많아요
        FLAT, // 평지라 편해요
        RESTROOM, // 화장실이 가까워요
        SCENERY, // 경치가 좋아요
        QUIET, // 사람이 적어요
        WATER // 급수대가 있어요
    }
}
