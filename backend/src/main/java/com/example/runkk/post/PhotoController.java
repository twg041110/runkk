package com.example.runkk.post;

import java.io.IOException;
import java.time.Duration;
import java.util.Map;

import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.example.runkk.auth.CurrentUser;
import com.example.runkk.common.ApiException;
import com.example.runkk.common.DailyLimit;

/**
 * 글 사진 올리기 · 보기
 * - POST /api/uploads (로그인 필요, 폼 칸 이름 file) → { url: "/uploads/파일이름" }. 이 주소를 글의 imageUrls에 넣어요
 * - GET /uploads/{파일이름} (로그인 없이) → 사진. 같은 이름의 파일은 바뀌지 않아서 폰이 오래 기억해 둬도 돼요
 */
@RestController
public class PhotoController {

    private final PhotoStore store;
    /** 한 사람이 하루에 올릴 수 있는 사진 수 (서버 디스크가 가득 차지 않게) */
    private final DailyLimit dailyLimit = new DailyLimit(200);

    public PhotoController(PhotoStore store) {
        this.store = store;
    }

    @PostMapping("/api/uploads")
    public Map<String, String> upload(@AuthenticationPrincipal Jwt jwt, @RequestParam("file") MultipartFile file)
            throws IOException {
        if (!dailyLimit.tryUse(String.valueOf(CurrentUser.id(jwt)))) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "오늘은 사진을 더 올릴 수 없어요. 내일 다시 시도해 주세요.");
        }
        return Map.of("url", store.save(file));
    }

    @GetMapping("/uploads/{name}")
    public ResponseEntity<Resource> view(@PathVariable String name) {
        return store.find(name)
                .map(path -> ResponseEntity.ok()
                        .contentType(name.endsWith(".png") ? MediaType.IMAGE_PNG : MediaType.IMAGE_JPEG)
                        .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic())
                        .body((Resource) new FileSystemResource(path)))
                .orElseThrow(() -> ApiException.notFound("사진을 찾을 수 없어요."));
    }
}
