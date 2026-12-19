package dev.resumegit.workspace.security;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class AppUserService {

    private final JdbcTemplate jdbc;

    public AppUserService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public AppUser saveGoogleUser(OidcUser googleUser) {
        String subject = googleUser.getSubject();
        if (subject == null || subject.isBlank()) {
            throw new IllegalArgumentException("Google did not provide a stable account identifier.");
        }
        return jdbc.queryForObject("""
                        INSERT INTO app_users (id, google_subject, email, display_name)
                        VALUES (?, ?, ?, ?)
                        ON CONFLICT (google_subject) DO UPDATE
                            SET email = EXCLUDED.email,
                                display_name = EXCLUDED.display_name,
                                updated_at = now()
                        RETURNING id, google_subject, email, display_name
                        """,
                (rs, row) -> new AppUser(rs.getObject("id", UUID.class), rs.getString("google_subject"),
                        rs.getString("email"), rs.getString("display_name")),
                UUID.randomUUID(), subject, googleUser.getEmail(), googleUser.getFullName());
    }

    public AppUser requireGoogleUser(String subject) {
        return jdbc.query("""
                        SELECT id, google_subject, email, display_name
                        FROM app_users WHERE google_subject = ?
                        """,
                (rs, row) -> new AppUser(rs.getObject("id", UUID.class), rs.getString("google_subject"),
                        rs.getString("email"), rs.getString("display_name")), subject)
                .stream().findFirst().orElseThrow(() -> new IllegalStateException("Signed-in account was not found."));
    }
}
