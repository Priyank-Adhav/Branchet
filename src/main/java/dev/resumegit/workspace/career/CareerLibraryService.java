package dev.resumegit.workspace.career;

import dev.resumegit.workspace.security.AppUser;
import dev.resumegit.workspace.security.AppUserService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class CareerLibraryService {
    private final JdbcTemplate jdbc;
    private final AppUserService users;

    public CareerLibraryService(JdbcTemplate jdbc, AppUserService users) {
        this.jdbc = jdbc;
        this.users = users;
    }

    public List<CareerLibraryEntry> list(String googleSubject) {
        AppUser owner = users.requireGoogleUser(googleSubject);
        return jdbc.query("""
                        SELECT id, category, title, content, created_at, updated_at
                        FROM career_library_entries WHERE owner_id = ? ORDER BY updated_at DESC, id
                        """, CareerLibraryService::mapEntry, owner.id());
    }

    public List<CareerLibraryEntry> selected(String googleSubject, List<UUID> ids) {
        if (ids == null || ids.isEmpty()) return List.of();
        if (ids.size() > 30 || ids.stream().distinct().count() != ids.size())
            throw new IllegalArgumentException("Choose up to 30 distinct Career Library items.");
        AppUser owner = users.requireGoogleUser(googleSubject);
        String placeholders = String.join(", ", java.util.Collections.nCopies(ids.size(), "?"));
        List<Object> arguments = new ArrayList<>();
        arguments.add(owner.id());
        arguments.addAll(ids);
        List<CareerLibraryEntry> found = jdbc.query("""
                        SELECT id, category, title, content, created_at, updated_at
                        FROM career_library_entries
                        WHERE owner_id = ? AND id IN (%s)
                        """.formatted(placeholders), CareerLibraryService::mapEntry, arguments.toArray());
        Map<UUID, CareerLibraryEntry> byId = new HashMap<>();
        found.forEach(entry -> byId.put(entry.id(), entry));
        if (byId.size() != ids.size()) throw new CareerEntryNotFoundException();
        return ids.stream().map(byId::get).toList();
    }

    public CareerLibraryEntry create(String googleSubject, CareerLibraryRequest request) {
        AppUser owner = users.requireGoogleUser(googleSubject);
        ValidEntry entry = validate(request);
        return jdbc.queryForObject("""
                        INSERT INTO career_library_entries (id, owner_id, category, title, content)
                        VALUES (?, ?, ?, ?, ?)
                        RETURNING id, category, title, content, created_at, updated_at
                        """, CareerLibraryService::mapEntry, UUID.randomUUID(), owner.id(),
                entry.category(), entry.title(), entry.content());
    }

    public CareerLibraryEntry update(String googleSubject, UUID id, CareerLibraryRequest request) {
        AppUser owner = users.requireGoogleUser(googleSubject);
        ValidEntry entry = validate(request);
        List<CareerLibraryEntry> updated = jdbc.query("""
                        UPDATE career_library_entries
                        SET category = ?, title = ?, content = ?, updated_at = now()
                        WHERE id = ? AND owner_id = ?
                        RETURNING id, category, title, content, created_at, updated_at
                        """, CareerLibraryService::mapEntry, entry.category(), entry.title(), entry.content(), id, owner.id());
        if (updated.isEmpty()) throw new CareerEntryNotFoundException();
        return updated.getFirst();
    }

    public void delete(String googleSubject, UUID id) {
        AppUser owner = users.requireGoogleUser(googleSubject);
        int deleted = jdbc.update("DELETE FROM career_library_entries WHERE id = ? AND owner_id = ?", id, owner.id());
        if (deleted == 0) throw new CareerEntryNotFoundException();
    }

    private static ValidEntry validate(CareerLibraryRequest request) {
        if (request == null) throw new IllegalArgumentException("Enter the library item details.");
        String category = clean(request.category());
        String title = clean(request.title());
        String content = request.content() == null ? "" : request.content().trim();
        if (category.isEmpty() || category.length() > 40)
            throw new IllegalArgumentException("Choose a category up to 40 characters long.");
        if (title.isEmpty() || title.length() > 120)
            throw new IllegalArgumentException("Enter a title up to 120 characters long.");
        if (content.isEmpty() || content.length() > 20000)
            throw new IllegalArgumentException("Enter details up to 20,000 characters long.");
        return new ValidEntry(category, title, content);
    }

    private static String clean(String value) {
        return value == null ? "" : value.trim();
    }

    private static CareerLibraryEntry mapEntry(java.sql.ResultSet rs, int row) throws java.sql.SQLException {
        return new CareerLibraryEntry(rs.getObject("id", UUID.class), rs.getString("category"), rs.getString("title"),
                rs.getString("content"), rs.getTimestamp("created_at").toInstant(), rs.getTimestamp("updated_at").toInstant());
    }

    private record ValidEntry(String category, String title, String content) { }
}
