package com.example.runkk;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** 서버가 켜져 있는지 확인하는 주소 (GET /api/ping → ok). 앱이 켜질 때와 배포 뒤 확인에 써요 */
@RestController
public class PingController {

    @GetMapping("/api/ping")
    public String ping() {
        return "ok";
    }
}
