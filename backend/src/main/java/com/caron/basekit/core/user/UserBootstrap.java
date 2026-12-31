package com.caron.basekit.core.user;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class UserBootstrap implements ApplicationRunner {
    private final UserService users;
    private final String login,password,name;
    UserBootstrap(UserService users,
            @Value("${BASEKIT_BOOTSTRAP_LOGIN_ID:}") String login,
            @Value("${BASEKIT_BOOTSTRAP_PASSWORD:}") String password,
            @Value("${BASEKIT_BOOTSTRAP_USER_NAME:시스템 관리자}") String name) {
        this.users=users;this.login=login;this.password=password;this.name=name;
    }
    @Override public void run(ApplicationArguments args) {
        if(login.isBlank() && password.isBlank()) return;
        if(login.isBlank() || password.isBlank()) throw new IllegalStateException("Both bootstrap environment variables are required");
        users.bootstrap(login,password,name);
    }
}
