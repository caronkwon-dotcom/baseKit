package com.caron.basekit.core.user;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.context.annotation.*;
import org.springframework.core.annotation.Order;
import org.springframework.security.authentication.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.password.*;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.SecurityContextHolderFilter;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.util.*;

@Configuration
public class UserSecurityConfiguration {
    @Bean PasswordEncoder passwordEncoder() {
        // Spring's vetted implementation: Argon2id, 19 MiB, t=2, p=1; salted per password.
        return new DelegatingPasswordEncoder("argon2id",Map.of("argon2id",new Argon2PasswordEncoder(16,32,1,19456,2)));
    }
    @Bean AuthenticationProvider accountAuthenticationProvider(UserService users) {
        return new AuthenticationProvider() {
            @Override public Authentication authenticate(Authentication request) {
                UserSession user=users.authenticate(request.getName(),Objects.toString(request.getCredentials(),""));
                if(user==null) throw new BadCredentialsException("로그인 ID 또는 비밀번호를 확인해 주세요.");
                // Business-role/menu grants are never inferred from SYSTEM_ADMIN.
                return UsernamePasswordAuthenticationToken.authenticated(user,null,List.of());
            }
            @Override public boolean supports(Class<?> type) { return UsernamePasswordAuthenticationToken.class.isAssignableFrom(type); }
        };
    }
    @Bean @Order(1)
    SecurityFilterChain accountSecurity(HttpSecurity http,UserService users,AuthenticationProvider provider) throws Exception {
        http.securityMatcher("/api/auth/**","/api/core/users/**","/api/core/roles/**")
            .authenticationProvider(provider)
            .csrf(csrf->csrf.csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()))
            .requestCache(cache->cache.disable())
            .authorizeHttpRequests(auth->auth
                .requestMatchers("/api/auth/session","/api/auth/login").permitAll()
                .requestMatchers("/api/auth/**").authenticated()
                .anyRequest().access((authentication,context)->{
                    var a=authentication.get();
                    boolean allowed=a!=null && a.getPrincipal() instanceof UserSession u && u.SYSTEM_ADMIN() && !users.changeRequired(u.USER_ID());
                    return new AuthorizationDecision(allowed);
                }))
            .formLogin(login->login.loginProcessingUrl("/api/auth/login").usernameParameter("LOGIN_ID").passwordParameter("PASSWORD")
                .successHandler((request,response,authentication)->{ response.setStatus(204); response.setHeader("Cache-Control","no-store"); })
                .failureHandler((request,response,error)->jsonError(response,401,"로그인 ID 또는 비밀번호를 확인해 주세요.")))
            .logout(logout->logout.logoutUrl("/api/auth/logout").invalidateHttpSession(true).clearAuthentication(true)
                .logoutSuccessHandler((request,response,authentication)->response.setStatus(204)))
            .exceptionHandling(error->error
                .authenticationEntryPoint((request,response,e)->jsonError(response,401,"로그인이 필요합니다."))
                .accessDeniedHandler((request,response,e)->jsonError(response,403,"권한이 없거나 비밀번호 변경이 필요합니다. 요청 토큰도 확인해 주세요.")))
            .addFilterAfter(new OncePerRequestFilter() {
                @Override protected void doFilterInternal(HttpServletRequest request,HttpServletResponse response,FilterChain chain) throws ServletException,IOException {
                    response.setHeader("Cache-Control","no-store");
                    var auth=SecurityContextHolder.getContext().getAuthentication();
                    if(auth!=null && auth.getPrincipal() instanceof UserSession user && !users.valid(user)) {
                        var session=request.getSession(false); if(session!=null) session.invalidate();
                        SecurityContextHolder.clearContext(); jsonError(response,401,"세션이 만료되었습니다. 다시 로그인해 주세요."); return;
                    }
                    chain.doFilter(request,response);
                }
            },SecurityContextHolderFilter.class);
        return http.build();
    }
    // No catch-all chain yet: preserve legacy principals and endpoint policies until the RBAC phase.
    private static void jsonError(HttpServletResponse response,int status,String message) throws IOException {
        response.setStatus(status); response.setContentType("application/json;charset=UTF-8");
        response.setHeader("Cache-Control","no-store");
        response.getWriter().write("{\"SUCCESS\":false,\"MESSAGE\":\""+message+"\"}");
    }
}
