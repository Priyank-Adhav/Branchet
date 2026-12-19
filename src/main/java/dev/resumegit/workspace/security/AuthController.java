package dev.resumegit.workspace.security;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AppUserService users;

    public AuthController(AppUserService users) {
        this.users = users;
    }

    @GetMapping("/csrf")
    public CsrfResponse csrf(CsrfToken token) {
        return new CsrfResponse(token.getToken(), token.getHeaderName());
    }

    @GetMapping("/me")
    public UserProfile me(@AuthenticationPrincipal OidcUser principal) {
        AppUser user = users.requireGoogleUser(principal.getSubject());
        return new UserProfile(user.email(), user.displayName());
    }

    public record CsrfResponse(String token, String headerName) { }
    public record UserProfile(String email, String displayName) { }
}
