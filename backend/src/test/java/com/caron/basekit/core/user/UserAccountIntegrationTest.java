package com.caron.basekit.core.user;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class UserAccountIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired UserService service;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder encoder;
    @Autowired ObjectMapper json;
    private final String password=UUID.randomUUID().toString();
    private org.springframework.test.web.servlet.request.RequestPostProcessor csrf() {
        return request -> {
            var tokens=new org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository();
            var token=tokens.loadToken(request);
            if(token==null) { token=tokens.generateToken(request);tokens.saveToken(token,request,new org.springframework.mock.web.MockHttpServletResponse()); }
            request.addHeader(token.getHeaderName(),token.getToken());return request;
        };
    }

    private UserData create(boolean admin) {
        var user=service.save(null,request("u"+UUID.randomUUID().toString().replace("-",""),admin,"Y",List.of()),"test");
        jdbc.update("UPDATE BSYUSER SET PASSWORD_CHANGE_REQUIRED_YN='N' WHERE USER_ID=?",user.USER_ID());
        return user;
    }
    private UserSaveRequest request(String login,boolean admin,String use,List<String> roles) {
        return new UserSaveRequest(login,"테스트 사용자","test@example.invalid","개발",use,admin?"Y":"N",null,roles,password);
    }
    private MockHttpSession login(UserData user) throws Exception {
        var result=mvc.perform(post("/api/auth/login").with(csrf()).param("LOGIN_ID",user.LOGIN_ID()).param("PASSWORD",password))
            .andExpect(status().isNoContent()).andReturn();
        return (MockHttpSession)result.getRequest().getSession(false);
    }
    @Test void deniesAnonymousAndNonAdminEvenWithAdminRole() throws Exception {
        mvc.perform(get("/api/core/users")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/core/users").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(request("newuser",false,"Y",List.of()))))
            .andExpect(status().isUnauthorized());
        var user=service.save(null,request("ordinary",false,"Y",List.of("ADMIN")),"test");
        jdbc.update("UPDATE BSYUSER SET PASSWORD_CHANGE_REQUIRED_YN='N' WHERE USER_ID=?",user.USER_ID());
        var session=login(user);
        mvc.perform(get("/api/core/users").session(session)).andExpect(status().isForbidden());
        mvc.perform(post("/api/core/users/anything/password-reset").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("TEMPORARY_PASSWORD",password))))
            .andExpect(status().isForbidden());
    }
    @Test void hashesAndNeverReturnsCredentialsOrVersionAndStoresMultipleRoles() throws Exception {
        var admin=create(true); var session=login(admin);
        mvc.perform(post("/api/core/users").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(request("MixedCase",false,"Y",List.of("ADMIN")))))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.DATA.LOGIN_ID").value("mixedcase"))
            .andExpect(jsonPath("$.DATA.PASSWORD_HASH").doesNotExist()).andExpect(jsonPath("$.DATA.AUTH_VERSION").doesNotExist())
            .andExpect(jsonPath("$.DATA.INITIAL_PASSWORD").doesNotExist()).andExpect(jsonPath("$.DATA.ROLE_IDS[0]").value("ADMIN"));
        String hash=jdbc.queryForObject("SELECT PASSWORD_HASH FROM BSYUSER WHERE LOGIN_ID='mixedcase'",String.class);
        assertThat(hash).startsWith("{argon2id}$argon2id$"); assertThat(encoder.matches(password,hash)).isTrue();
        assertThat(encoder.encode(password)).isNotEqualTo(hash);
        mvc.perform(get("/api/core/users").session(session)).andExpect(status().isOk()).andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString(hash))));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM BSYUSERAUDIT WHERE ACTION_CODE='CREATE' AND ACTOR_ID=?",Integer.class,admin.USER_ID())).isEqualTo(1);
    }
    @Test void rejectsDuplicateIdAndInvalidRoleAndPasswordAndImmutableLogin() throws Exception {
        var admin=create(true); var session=login(admin);
        mvc.perform(post("/api/core/users").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(request(admin.LOGIN_ID().toUpperCase(Locale.ROOT),false,"Y",List.of()))))
            .andExpect(status().isConflict());
        assertThatThrownBy(()->service.save(null,request("badrole",false,"Y",List.of("MISSING")),admin.USER_ID())).isInstanceOf(org.springframework.web.server.ResponseStatusException.class);
        var invalid=new UserSaveRequest("shortpass","이름",null,null,"Y","N",0,List.of(),"short");
        mvc.perform(post("/api/core/users").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(invalid))).andExpect(status().isBadRequest());
        mvc.perform(put("/api/core/users/"+admin.USER_ID()).session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(request("different",true,"Y",List.of())))).andExpect(status().isBadRequest());
    }
    @Test void requiresCsrfForEveryMutationIncludingLoginLogoutAndReset() throws Exception {
        var admin=create(true);var session=login(admin);
        mvc.perform(post("/api/auth/login").param("LOGIN_ID",admin.LOGIN_ID()).param("PASSWORD",password)).andExpect(status().isForbidden());
        mvc.perform(post("/api/auth/logout").session(session)).andExpect(status().isForbidden());
        mvc.perform(post("/api/core/users/"+admin.USER_ID()+"/password-reset").session(session).contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isForbidden());
    }
    @Test void rotatesSessionIdUsingActualSessionCsrfToken() throws Exception {
        var pre=mvc.perform(get("/api/auth/session")).andExpect(status().isOk()).andExpect(header().string("Cache-Control",org.hamcrest.Matchers.containsString("no-store"))).andReturn();
        var data=json.readTree(pre.getResponse().getContentAsString()).get("DATA");
        var session=(MockHttpSession)pre.getRequest().getSession(false);String old=session.getId();
        var admin=create(true);
        mvc.perform(post("/api/auth/login").session(session).header(data.get("CSRF_HEADER").asText(),data.get("CSRF_TOKEN").asText()).param("LOGIN_ID",admin.LOGIN_ID()).param("PASSWORD",password)).andExpect(status().isNoContent());
        assertThat(session.getId()).isNotEqualTo(old);
        assertThat(session.getAttribute("SPRING_SECURITY_CONTEXT").toString()).doesNotContain(password,"{argon2id}");
    }
    @Test void initialAndExpiredPasswordCannotUseAdministrationUntilChanged() throws Exception {
        var user=service.save(null,request("initialadmin",true,"Y",List.of()),"test");
        var session=login(user);
        mvc.perform(get("/api/core/users").session(session)).andExpect(status().isForbidden());
        String next=UUID.randomUUID().toString();
        mvc.perform(post("/api/auth/password").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("CURRENT_PASSWORD",password,"NEW_PASSWORD",next))))
            .andExpect(status().isOk());
        assertThat(session.isInvalid()).isTrue();
        assertThat(service.changeRequired(user.USER_ID())).isFalse();
        jdbc.update("UPDATE BSYUSER SET PASSWORD_CHANGE_CYCLE_DAYS=1,PASSWORD_CHANGED_AT=? WHERE USER_ID=?",java.time.OffsetDateTime.now().minusDays(2),user.USER_ID());
        assertThat(service.changeRequired(user.USER_ID())).isTrue();
        jdbc.update("UPDATE BSYUSER SET PASSWORD_CHANGE_CYCLE_DAYS=0 WHERE USER_ID=?",user.USER_ID());
        assertThat(service.changeRequired(user.USER_ID())).isFalse();
    }
    @Test void locksOnFiveFailuresSuccessResetsCountAndUnlockIsSeparateFromPasswordReset() throws Exception {
        var user=create(false);
        for(int i=0;i<2;i++) assertThat(service.authenticate(user.LOGIN_ID(),"wrong")).isNull();
        assertThat(service.authenticate(user.LOGIN_ID(),password)).isNotNull();
        assertThat(jdbc.queryForObject("SELECT LOGIN_FAIL_COUNT FROM BSYUSER WHERE USER_ID=?",Integer.class,user.USER_ID())).isZero();
        for(int i=0;i<5;i++) mvc.perform(post("/api/auth/login").with(csrf()).param("LOGIN_ID",user.LOGIN_ID()).param("PASSWORD","wrong")).andExpect(status().isUnauthorized());
        assertThat(jdbc.queryForObject("SELECT LOCKED_YN FROM BSYUSER WHERE USER_ID=?",String.class,user.USER_ID())).isEqualTo("Y");
        assertThat(service.authenticate(user.LOGIN_ID(),password)).isNull();
        var admin=create(true);service.resetPassword(user.USER_ID(),password,admin.USER_ID());
        assertThat(service.authenticate(user.LOGIN_ID(),password)).isNull();
        service.unlock(user.USER_ID(),admin.USER_ID());
        assertThat(service.authenticate(user.LOGIN_ID(),password)).isNotNull();
        assertThat(service.changeRequired(user.USER_ID())).isTrue();
    }
    @Test void resetAndForceLogoutAndDisableInvalidateExistingSession() throws Exception {
        var admin=create(true);var other=create(true);var session=login(other);
        service.resetPassword(other.USER_ID(),UUID.randomUUID().toString(),admin.USER_ID());
        mvc.perform(get("/api/core/users").session(session)).andExpect(status().isUnauthorized());
        var target=create(false);var normal=login(target);
        service.forceLogout(target.USER_ID(),admin.USER_ID());
        mvc.perform(get("/api/auth/session").session(normal)).andExpect(status().isUnauthorized());
        var normal2=login(target);
        service.save(target.USER_ID(),new UserSaveRequest(target.LOGIN_ID(),"이름",null,null,"N","N",null,List.of(),null),admin.USER_ID());
        mvc.perform(get("/api/auth/session").session(normal2)).andExpect(status().isUnauthorized());
    }
    @Test void protectsLastAdminAndLogicalDeleteCannotReuseLogin() throws Exception {
        var admin=create(true);
        assertThatThrownBy(()->service.delete(admin.USER_ID(),admin.USER_ID())).isInstanceOf(org.springframework.web.server.ResponseStatusException.class);
        assertThatThrownBy(()->service.save(admin.USER_ID(),new UserSaveRequest(admin.LOGIN_ID(),"이름",null,null,"Y","N",null,List.of(),null),admin.USER_ID())).isInstanceOf(org.springframework.web.server.ResponseStatusException.class);
        var other=create(true);service.delete(other.USER_ID(),admin.USER_ID());
        assertThatThrownBy(()->service.save(null,request(other.LOGIN_ID(),false,"Y",List.of()),admin.USER_ID())).isInstanceOf(org.springframework.web.server.ResponseStatusException.class);
    }
    @Test void bootstrapIsIdempotentDoesNotAssignAnyBusinessRolesOrMenuGrants() {
        int grants=jdbc.queryForObject("SELECT COUNT(*) FROM BSYROLEPROG",Integer.class);
        service.bootstrap("initialadmin",password,"관리자");service.bootstrap("anotheradmin",UUID.randomUUID().toString(),"다른 관리자");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM BSYUSER WHERE SYSTEM_ADMIN_YN='Y'",Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM BSYUSERROLE",Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM BSYROLEPROG",Integer.class)).isEqualTo(grants);
    }
    @Test void searchEscapesWildcardsAndRoleChangeRevokesSessionAndNoSignupEndpoint() throws Exception {
        var admin=create(true);var target=create(false);var session=login(target);
        assertThat(service.find("%","","")).isEmpty();
        service.save(target.USER_ID(),new UserSaveRequest(target.LOGIN_ID(),"이름",null,null,"Y","N",null,List.of("ADMIN"),null),admin.USER_ID());
        mvc.perform(get("/api/auth/session").session(session)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/signup").with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isUnauthorized());
    }
    @Test void inactiveRolesAreRetainedOnEditButCannotBeNewlyAssigned() {
        var admin=create(true);
        jdbc.update("INSERT INTO BSYROLE(ROLE_ID,ROLE_CODE,ROLE_NAME,USE_YN,REG_BY,MOD_BY) VALUES('INACTIVE_TEST','INACTIVE_TEST','미사용 테스트','Y','test','test')");
        var target=service.save(null,request("oldroleuser",false,"Y",List.of("INACTIVE_TEST")),admin.USER_ID());
        jdbc.update("UPDATE BSYROLE SET USE_YN='N' WHERE ROLE_ID='INACTIVE_TEST'");
        var read=service.find("oldroleuser","","").getFirst();
        assertThat(read.ROLE_IDS()).containsExactly("INACTIVE_TEST");
        var updated=service.save(target.USER_ID(),new UserSaveRequest(target.LOGIN_ID(),"수정 이름",null,null,"Y","N",null,read.ROLE_IDS(),null),admin.USER_ID());
        assertThat(updated.ROLE_IDS()).containsExactly("INACTIVE_TEST");
        assertThatThrownBy(()->service.save(null,request("newroleuser",false,"Y",List.of("INACTIVE_TEST")),admin.USER_ID())).isInstanceOf(org.springframework.web.server.ResponseStatusException.class);
    }
}
