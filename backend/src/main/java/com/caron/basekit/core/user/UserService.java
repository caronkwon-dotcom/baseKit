package com.caron.basekit.core.user;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.OffsetDateTime;
import java.util.*;

@Service
public class UserService {
    private final UserRepository repo;
    private final PasswordEncoder encoder;
    private final int defaultCycle;
    private final String dummyHash;
    public UserService(UserRepository repo,PasswordEncoder encoder,
            @Value("${basekit.auth.password-change-cycle-days:0}") int defaultCycle) {
        if(defaultCycle<0 || defaultCycle>3650) throw new IllegalArgumentException("Invalid password cycle");
        this.repo=repo; this.encoder=encoder; this.defaultCycle=defaultCycle;
        this.dummyHash=encoder.encode(UUID.randomUUID().toString());
    }
    private static ResponseStatusException reject(HttpStatus status,String message) { return new ResponseStatusException(status,message); }
    private UserRepository.Account required(String id,boolean lock) {
        var a=repo.account(id,false,lock);
        if(a==null) throw reject(HttpStatus.NOT_FOUND,"사용자를 찾을 수 없습니다.");
        return a;
    }
    public static void validatePassword(String password) {
        if(password==null || password.length()<12 || password.length()>128 || password.isBlank())
            throw reject(HttpStatus.BAD_REQUEST,"비밀번호는 12~128자로 입력해 주세요.");
    }
    private String login(String value) {
        String v=value.trim().toLowerCase(Locale.ROOT);
        if(!v.matches("[a-z0-9][a-z0-9._@-]{2,99}"))
            throw reject(HttpStatus.BAD_REQUEST,"로그인 ID는 영문·숫자로 시작하는 3~100자(영문·숫자·._@-)입니다.");
        return v;
    }
    @Transactional(readOnly=true)
    public List<UserData> find(String keyword,String useYn,String lockedYn) {
        return repo.find(keyword==null?"":keyword.trim(),useYn==null?"":useYn,lockedYn==null?"":lockedYn);
    }
    @Transactional
    public UserData save(String id,UserSaveRequest r,String actor) {
        repo.lockAdministration();
        boolean create=id==null;
        var before=create?null:required(id,true);
        String login=login(r.LOGIN_ID());
        if(!create && !before.login().equals(login)) throw reject(HttpStatus.BAD_REQUEST,"로그인 ID는 변경할 수 없습니다.");
        if(r.USER_NAME().trim().isEmpty()) throw reject(HttpStatus.BAD_REQUEST,"사용자명을 입력해 주세요.");
        var roleIds=new LinkedHashSet<>(r.ROLE_IDS());
        var previousRoles=create?List.<String>of():repo.roles(id);
        for(String role:roleIds) if(!previousRoles.contains(role) && !repo.jdbc().queryForObject("SELECT COUNT(*) FROM BSYROLE WHERE ROLE_ID=? AND USE_YN='Y' AND DEL_YN='N'",Integer.class,role).equals(1))
            throw reject(HttpStatus.BAD_REQUEST,"사용 가능한 역할을 선택해 주세요.");
        if(!create && before.admin() && (!"Y".equals(r.USE_YN()) || !"Y".equals(r.SYSTEM_ADMIN_YN()))) protectLastAdmin(id);
        if(create) { validatePassword(r.INITIAL_PASSWORD()); id=UUID.randomUUID().toString(); }
        else if(r.INITIAL_PASSWORD()!=null && !r.INITIAL_PASSWORD().isEmpty()) throw reject(HttpStatus.BAD_REQUEST,"비밀번호는 별도 초기화 기능을 사용해 주세요.");
        try {
            if(create) repo.jdbc().update("INSERT INTO BSYUSER(USER_ID,LOGIN_ID,USER_NAME,EMAIL,DEPARTMENT_NAME,USE_YN,SYSTEM_ADMIN_YN,PASSWORD_HASH,PASSWORD_CHANGE_CYCLE_DAYS,REG_BY,MOD_BY) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                id,login,r.USER_NAME().trim(),empty(r.EMAIL()),empty(r.DEPARTMENT_NAME()),r.USE_YN(),r.SYSTEM_ADMIN_YN(),encoder.encode(r.INITIAL_PASSWORD()),r.PASSWORD_CHANGE_CYCLE_DAYS(),actor,actor);
            else repo.jdbc().update("UPDATE BSYUSER SET USER_NAME=?,EMAIL=?,DEPARTMENT_NAME=?,USE_YN=?,SYSTEM_ADMIN_YN=?,PASSWORD_CHANGE_CYCLE_DAYS=?,AUTH_VERSION=AUTH_VERSION+1,MOD_DT=CURRENT_TIMESTAMP,MOD_BY=? WHERE USER_ID=?",
                r.USER_NAME().trim(),empty(r.EMAIL()),empty(r.DEPARTMENT_NAME()),r.USE_YN(),r.SYSTEM_ADMIN_YN(),r.PASSWORD_CHANGE_CYCLE_DAYS(),actor,id);
        } catch(DuplicateKeyException e) { throw reject(HttpStatus.CONFLICT,"이미 사용된 로그인 ID입니다. 삭제한 계정의 ID도 재사용하지 않습니다."); }
        repo.jdbc().update("DELETE FROM BSYUSERROLE WHERE USER_ID=?",id);
        for(String role:roleIds) repo.jdbc().update("INSERT INTO BSYUSERROLE(USER_ID,ROLE_ID,REG_BY) VALUES(?,?,?)",id,role,actor);
        repo.audit(actor,id,create?"CREATE":"UPDATE","SUCCESS");
        String savedId=id;
        return repo.find(login,"","").stream().filter(u->u.USER_ID().equals(savedId)).findFirst().orElseThrow();
    }
    private static String empty(String v) { return v==null || v.isBlank()?null:v.trim(); }
    private void protectLastAdmin(String id) {
        int others=repo.jdbc().queryForObject("SELECT COUNT(*) FROM BSYUSER WHERE SYSTEM_ADMIN_YN='Y' AND USE_YN='Y' AND DEL_YN='N' AND LOCKED_YN='N' AND USER_ID<>?",Integer.class,id);
        if(others==0) throw reject(HttpStatus.CONFLICT,"마지막 사용 가능한 시스템 관리자는 삭제·미사용·권한 해제할 수 없습니다.");
    }
    @Transactional
    public void delete(String id,String actor) {
        repo.lockAdministration(); var a=required(id,true); if(a.admin()) protectLastAdmin(id);
        repo.jdbc().update("UPDATE BSYUSER SET DEL_YN='Y',USE_YN='N',AUTH_VERSION=AUTH_VERSION+1,MOD_DT=CURRENT_TIMESTAMP,MOD_BY=? WHERE USER_ID=?",actor,id);
        repo.audit(actor,id,"DELETE","SUCCESS");
    }
    @Transactional
    public void resetPassword(String id,String password,String actor) {
        validatePassword(password); repo.lockAdministration(); required(id,true);
        writePassword(id,password,true,actor);
        repo.audit(actor,id,"PASSWORD_RESET","SUCCESS");
    }
    private void writePassword(String id,String password,boolean required,String actor) {
        repo.jdbc().update("UPDATE BSYUSER SET PASSWORD_HASH=?,PASSWORD_CHANGED_AT=CURRENT_TIMESTAMP,PASSWORD_CHANGE_REQUIRED_YN=?,AUTH_VERSION=AUTH_VERSION+1,MOD_DT=CURRENT_TIMESTAMP,MOD_BY=? WHERE USER_ID=?",
            encoder.encode(password),required?"Y":"N",actor,id);
    }
    @Transactional
    public void unlock(String id,String actor) {
        repo.lockAdministration(); required(id,true);
        repo.jdbc().update("UPDATE BSYUSER SET LOGIN_FAIL_COUNT=0,LOCKED_YN='N',LOCKED_AT=NULL,AUTH_VERSION=AUTH_VERSION+1,MOD_DT=CURRENT_TIMESTAMP,MOD_BY=? WHERE USER_ID=?",actor,id);
        repo.audit(actor,id,"ACCOUNT_UNLOCK","SUCCESS");
    }
    @Transactional
    public void forceLogout(String id,String actor) {
        repo.lockAdministration(); required(id,true);
        repo.jdbc().update("UPDATE BSYUSER SET AUTH_VERSION=AUTH_VERSION+1,MOD_DT=CURRENT_TIMESTAMP,MOD_BY=? WHERE USER_ID=?",actor,id);
        repo.audit(actor,id,"FORCE_LOGOUT","SUCCESS");
    }
    /** Failures return null so failure counters commit before the provider rejects authentication. */
    @Transactional
    public UserSession authenticate(String login,String password) {
        if(login==null || login.length()>100 || password==null || password.length()>128) return null;
        var a=repo.account(login.trim().toLowerCase(Locale.ROOT),true,true);
        boolean matches=encoder.matches(password,a==null?dummyHash:a.hash());
        if(a==null) { repo.audit("anonymous",null,"LOGIN","FAILURE"); return null; }
        if(!a.enabled() || a.locked()) { repo.audit("anonymous",a.id(),"LOGIN","FAILURE"); return null; }
        if(!matches) {
            repo.jdbc().update("UPDATE BSYUSER SET LOGIN_FAIL_COUNT=LOGIN_FAIL_COUNT+1,LOCKED_YN=CASE WHEN LOGIN_FAIL_COUNT+1>=5 THEN 'Y' ELSE 'N' END,LOCKED_AT=CASE WHEN LOGIN_FAIL_COUNT+1>=5 THEN CURRENT_TIMESTAMP ELSE NULL END,AUTH_VERSION=AUTH_VERSION+CASE WHEN LOGIN_FAIL_COUNT+1>=5 THEN 1 ELSE 0 END WHERE USER_ID=?",a.id());
            repo.audit("anonymous",a.id(),"LOGIN","FAILURE"); return null;
        }
        repo.jdbc().update("UPDATE BSYUSER SET LOGIN_FAIL_COUNT=0,LAST_LOGIN_AT=CURRENT_TIMESTAMP WHERE USER_ID=?",a.id());
        repo.audit(a.id(),a.id(),"LOGIN","SUCCESS");
        return new UserSession(a.id(),a.login(),a.name(),a.admin(),a.version());
    }
    @Transactional(readOnly=true)
    public boolean valid(UserSession session) {
        var a=repo.account(session.USER_ID(),false,false);
        return a!=null && a.enabled() && !a.locked() && a.version()==session.AUTH_VERSION();
    }
    @Transactional(readOnly=true)
    public boolean changeRequired(String id) {
        var a=required(id,false); int cycle=a.cycle()==null?defaultCycle:a.cycle();
        return a.changeRequired() || (cycle>0 && !a.changedAt().plusDays(cycle).isAfter(OffsetDateTime.now()));
    }
    @Transactional
    public void changePassword(UserSession session,String current,String next) {
        validatePassword(next); var a=required(session.USER_ID(),true);
        if(a.version()!=session.AUTH_VERSION() || !a.enabled() || a.locked()) throw reject(HttpStatus.UNAUTHORIZED,"다시 로그인해 주세요.");
        if(current==null || current.length()>128 || !encoder.matches(current,a.hash())) throw reject(HttpStatus.BAD_REQUEST,"현재 비밀번호가 일치하지 않습니다.");
        if(encoder.matches(next,a.hash())) throw reject(HttpStatus.BAD_REQUEST,"현재 비밀번호와 다른 비밀번호를 입력해 주세요.");
        writePassword(a.id(),next,false,a.id()); repo.audit(a.id(),a.id(),"PASSWORD_CHANGE","SUCCESS");
    }
    @Transactional
    public void bootstrap(String login,String password,String name) {
        repo.lockAdministration();
        // Never reissue/reset an existing installation's administrator at each restart.
        if(repo.jdbc().queryForObject("SELECT COUNT(*) FROM BSYUSER WHERE SYSTEM_ADMIN_YN='Y'",Integer.class)>0) return;
        save(null,new UserSaveRequest(login,name,null,null,"Y","Y",null,List.of(),password),"bootstrap");
        // No BSYUSERROLE, BSYROLEPROG or BSYROLEBTGP grants are created here.
    }
}
