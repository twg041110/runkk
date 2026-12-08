package com.example.runkk.post;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import com.example.runkk.common.ApiException;
import com.example.runkk.member.MemberRepository;
import com.example.runkk.post.PostRepositories.PostImageRepository;

/**
 * 사진 파일(글 사진 · 프로필 사진)을 서버 폴더에 저장 · 찾기 · 지우기
 *
 * - 폴더: runkk.upload.dir (서버에서는 docker-compose의 uploads 볼륨, 내 PC에서는 backend/uploads)
 * - 파일 이름은 서버가 새로 만들어요 (무작위 이름 + .jpg/.png). 올린 사람이 정한 이름은 쓰지 않아서 덮어쓰기 · 다른 폴더 접근이 안 돼요
 * - 사진인지는 파일 맨 앞 글자(JPG는 FF D8 FF, PNG는 89 50 4E 47)를 보고 알아봐요. 파일 이름이나 종류 표시는 믿지 않아요
 * - 글에는 "/uploads/파일이름" 주소로 저장해요. 앱이 서버 주소를 앞에 붙여서 보여 줘요 (서버 IP가 바뀌어도 그대로 쓸 수 있게)
 */
@Component
public class PhotoStore {

    public static final String URL_PREFIX = "/uploads/";
    public static final long MAX_BYTES = 10L * 1024 * 1024;
    public static final String TOO_LARGE = "사진은 한 장에 10MB까지 올릴 수 있어요.";

    private static final Logger log = LoggerFactory.getLogger(PhotoStore.class);
    private static final Pattern NAME = Pattern.compile("[0-9a-f-]{36}\\.(jpg|png)");

    private final Path dir;
    private final PostImageRepository images;
    private final MemberRepository members;

    public PhotoStore(@Value("${runkk.upload.dir}") String dir, PostImageRepository images, MemberRepository members) {
        this.dir = Path.of(dir).toAbsolutePath();
        this.images = images;
        this.members = members;
    }

    /** 사진을 저장하고 "/uploads/파일이름" 주소를 돌려줘요 */
    public String save(MultipartFile file) throws IOException {
        if (file.isEmpty()) {
            throw ApiException.badRequest("사진 파일이 비어 있어요.");
        }
        if (file.getSize() > MAX_BYTES) {
            throw ApiException.badRequest(TOO_LARGE);
        }
        byte[] bytes = file.getBytes();
        String ext = startsWith(bytes, 0xFF, 0xD8, 0xFF) ? "jpg"
                : startsWith(bytes, 0x89, 'P', 'N', 'G') ? "png" : null;
        if (ext == null) {
            throw ApiException.badRequest("사진(JPG · PNG)만 올릴 수 있어요.");
        }
        Files.createDirectories(dir);
        String name = UUID.randomUUID() + "." + ext;
        Files.write(dir.resolve(name), bytes);
        return URL_PREFIX + name;
    }

    /** 서버가 만든 모양의 이름이고 파일이 있을 때만 찾아요 */
    public Optional<Path> find(String name) {
        if (!NAME.matcher(name).matches()) {
            return Optional.empty();
        }
        Path path = dir.resolve(name);
        return Files.isRegularFile(path) ? Optional.of(path) : Optional.empty();
    }

    /** "/uploads/파일이름" 주소의 파일을 지워요. 다른 모양의 주소는 그냥 둬요 */
    public void delete(String url) {
        if (!url.startsWith(URL_PREFIX)) {
            return;
        }
        find(url.substring(URL_PREFIX.length())).ifPresent(path -> {
            try {
                Files.deleteIfExists(path);
            } catch (IOException e) {
                log.warn("사진 파일을 지우지 못했어요: {}", path, e);
            }
        });
    }

    /** 이제 아무 글 · 회원도 쓰지 않는 사진이면 파일을 지워요 (같은 주소를 쓰는 곳이 남아 있으면 그대로 둬요) */
    public void deleteIfUnused(String url) {
        if (url != null && !images.existsByImageUrl(url) && !members.existsByProfileImageUrl(url)) {
            delete(url);
        }
    }

    private static boolean startsWith(byte[] bytes, int... head) {
        if (bytes.length < head.length) {
            return false;
        }
        for (int i = 0; i < head.length; i++) {
            if ((bytes[i] & 0xFF) != head[i]) {
                return false;
            }
        }
        return true;
    }
}
